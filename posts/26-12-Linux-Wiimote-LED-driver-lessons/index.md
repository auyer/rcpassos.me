---
title: Having Fun with the Wiimote Linux Driver, and Lessons Learned
date: 2026-12-01
ogImage: './wiimote.png'
---

I was testing how my Nintendo Wii remotes behave on Linux, and noticed only the first LED would turn on after each controller connected.
If you played with these consoles, you may probably remember that each controller gets a different LED on, indicating the ID of the player.
This wasn't a bug, it was a hard-coded line: when connected, turn on LED 1.
So I decided this would be something fun to implement!

## The feature

Each controller should light up one LED (from 1 to 4) according to the order they connect. This LED should not change, unless requested via the user-space API.
If a controller disconnects, the next to connect should take its place. ([check the video demo in the end!](#video-demo))

## First Ideas

First, I should mention that these drivers are much simpler than you might expect.
They are built on top of many abstraction layers that handle Bluetooth, input handling, and even the life-cycle of an input device (as part of the Linux input subsystem).

My first thought was "each controller should know what LED to turn on".
It wasn't wrong, but I quickly figured that one controller shouldn't be poking its "colleagues" to figure out what position it should be in.

"_Maybe if I stored a list on the driver itself..._".
I imagined creating a new `static struct` with a list of controllers would be simple enough.
But I would need to implement all the logic for ID reclamation, allocation, and the life cycle of this new object.

Then I started researching if there were any pre-existing lists of devices in the Linux Kernel.
"_There surely is a 'list of all devices' somewhere, right?_"
In this search, I learned a bit more about the object hierarchy all the way from `kobject` to each specific driver,

And eventually found out about the `idr` and `ida structs`.
It was a lot simpler than looking at lists of objects.
I only need a list of "ids", and each controller takes one from it!

## struct ida

This is probably common knowledge for kernel developers, as `struct ida` is the Kernel's ID Allocator.
It is very convenient and easy to use.

In hid-wiimote, the module-wide `DEFINE_IDA(wiimote_ida)` provides race-free player slot numbering without maintaining or locking a custom list of wiimote instances.
IDA only tracks whether an integer ID is taken, using a single bit per ID.
Other options I found are its cousin IDR (which maps IDs to object pointers) and an atomic_t counter (which never reuses freed numbers).

Internally, `struct ida` wraps a self-locking `struct xarray` that stores allocation bitmaps (packing small ID sets directly into an inline XArray value entry).

When a controller connects in `wiimote_hid_probe()`, `ida_alloc_range(&wiimote_ida, 1, 255, GFP_KERNEL)` acquires the XArray's internal IRQ-safe spinlock,
finds and sets the lowest zero bit between 1 and 255 (keeping 0 in u8 player_id as the unassigned sentinel),
and returns that number to drive player LED cycling `((player_id - 1) % 4)`, debugfs (player_id), and log messages.

When a controller disconnects in `wiimote_destroy()`, `ida_free()` clears its bit so a reconnecting controller immediately reclaims the lowest vacated player slot (e.g., Player 1), and `ida_destroy()` releases any backing XArray memory on module unload.

## Object hierarchy & allocation

While investigating my initial ideas, I looked into all the objects that were related to each controller instance in the Kernel.
It is very interesting!

Doing simple jumps from the controller `struct`, I traced `&wdata->hdev->dev.kobj` to `kobject ⊂ device ⊂ hid_device`.
Above it, `wiimote_data` dynamically registers child subsystem devices (`input_dev` for buttons/accelerometer/IR/Motion Plus/extensions, `led_classdev`, and `power_supply`) with `&wdata->hdev->dev` as their parent in the device tree.
But the way these are built and reference each other is what I want to express here.

In the Linux HID driver model, device representation progresses from generic kernel infrastructure to hardware-specific state across four layers.
At the base, `struct kobject` (`hdev->dev.kobj`) provides reference counting, sysfs directory lifetime, and user-space uevent notifications.

Embedding `kobject`, `struct device` (`hdev->dev`) integrates the hardware into the Linux Driver Model, managing bus/driver binding, sysfs attributes
(extension, devtype, calibration files), the driver_data pointer, and the parent-child device tree hierarchy.

Embedding `device`, `struct hid_device` (`wdata->hdev`) implements the transport-agnostic HID layer, handling report descriptor parsing, low-level transport I/O
(hid_hw_output_report), quirks, hidraw, and base debugfs directories (`hdev->debug_dir`).

Finally, rather than embedding hid_device, the driver-specific `struct wiimote_data` is dynamically allocated on probe and bi-directionally linked via `wdata->hdev`` and`hid_set_drvdata()`.
This is the specific driver, and it manages Wiimote protocol state, output report queuing, synchronous EEPROM/register commands, debugfs hooks (wiimote_debug),
hotplug polling, and the modular sub-devices (input_dev, led_classdev, power_supply) registered as children of`hdev->dev`.

**Did you notice the objects are allocated differently?**

The "lower part" (`kobject`, `device`, `hid_device`) are all allocated in a single contiguous block by a **single call** to `hid_allocate_device` -> `kzalloc_obj(*hdev)`.
This happens when a transport driver (Bluetooth/USB) discovers the hardware.
Being contiguous makes it possible to reference each other using **compile-time "pointer" arithmetic, zero dereference**. I found this fascinatingg.
These also carry the `kref` in their structs (`kobject` and `hid_device`), making them "reference counted objects".
This makes the Kernel automatically call a set of callbacks to handle their lifetime when nothing is referencing them.
_More details [on the docs](https://docs.kernel.org/core-api/kref.html)._

The "upper part" (`wiimote_data` and its children), has to be done differently.
Because `struct hid_device` is already allocated before the Kernel matches `wiimote_hid_driver` (and a `hid_device` can be unbound and rebound across different drivers like `hid-generic` vs. `hid-wiimote`).
The creation of this part happens by the "probe" process, and its lifetime exists between `.probe()` and `.remove()`.

At first, I thought it would be simpler to have everything referenced by pointers. A simple shared model.
However, the embedding gives us _unified lifetime & single-allocation simplicity_: 1 kzalloc, 1 kfree. No partial allocation failures, and kobject/device/hid_device can never get out of sync or dangle relative to one another.
This also allows for type-safe C inheritance. I took this for granted, but C does not give it to us: `struct device` is a generic base "class" extended by `hid_device`).
Conversely, pointers (`driver_data``) are used at the`hid_device`↔`wiimote_data` boundary because ownership and lifetimes are separate.
Lastly, avoiding pointer dereferences and improving cache locality are nice for performance too, but not the main win in my opinion.

## Extra "<linux/cleanup.h>"

Since I was putting my hand on this driver, I decided also to employ a few things I learned watching a [Greg's talk](https://youtu.be/Nzmj7K0FNRY) that covered some modern "rust-like" memory cleanup strategies: `linux/cleanup.h`.

Under the hood, these helpers rely on the GCC/Clang `__cleanup` variable attribute `(__attribute__((__cleanup__(func))))`, which instructs the compiler to automatically invoke a cleanup callback whenever a local stack variable goes out of scope.
This brings RAII-style deterministic teardown to C without changing runtime semantics.

In commit `4a487cd0edef4 ("HID: wiimote: replace spinlock pairs with scoped_guard")`, I replaced manual `spin_lock_irqsave()/spin_unlock_irqrestore()` and `spin_lock_irq()/spin_unlock_irq()` pairs with `scoped_guard()`.
Internally, it wraps the `spinlock_t *` (along with the saved flags for irqsave) in a small stack object.
Its constructor acquires the lock and the `__cleanup` destructor releases it.
This eliminated repetitive unsigned long flags declarations, made critical sections visually explicit, and guaranteed `&wdata->state.lock` cannot be left locked on future control-flow changes.

```c diff
@@ -362,13 +363,12 @@ void wiiproto_req_rmem(struct wiimote_data *wdata, bool eeprom, __u32 offset,
 int wiimote_cmd_write(struct wiimote_data *wdata, __u32 offset,
                                                const __u8 *wmem, __u8 size)
 {
-       unsigned long flags;
        int ret;

-       spin_lock_irqsave(&wdata->state.lock, flags);
-       wiimote_cmd_set(wdata, WIIPROTO_REQ_WMEM, 0);
-       wiiproto_req_wreg(wdata, offset, wmem, size);
-       spin_unlock_irqrestore(&wdata->state.lock, flags);
+       scoped_guard(spinlock_irqsave, &wdata->state.lock) {
+               wiimote_cmd_set(wdata, WIIPROTO_REQ_WMEM, 0);
+               wiiproto_req_wreg(wdata, offset, wmem, size);
+       }
```

In commit `1484db59f5847 ("HID: wiimote: led_probe with scoped cleanup")`, I applied scope-based memory management to `wiimod_led_probe()` using `__free(kfree)`. This declaration attaches a cleanup handler that calls `kfree(led)` if led is non-NULL when the function exits.
If `led_classdev_register()` fails, returning the error code directly now triggers automatic deallocation
without needing a `goto err_free` label.
Conversely, once registration succeeds, calling `retain_and_null_ptr(led)` sets the local pointer to NULL before
returning 0, disarming the cleanup handler.

```c diff
 static int wiimod_led_probe(const struct wiimod_ops *ops,
                            struct wiimote_data *wdata)
 {
+       struct led_classdev *led __free(kfree) = NULL;
        struct device *dev = &wdata->hdev->dev;
        size_t namesz = strlen(dev_name(dev)) + 9;
-       struct led_classdev *led;
        char *name;
        int ret;

@@ -359,15 +359,14 @@ static int wiimod_led_probe(const struct wiimod_ops *ops,

        wdata->leds[ops->arg] = led;
        ret = led_classdev_register(dev, led);
-       if (ret)
-               goto err_free;
+       if (ret) {
+               wdata->leds[ops->arg] = NULL;
+               return ret;
+       }
+
+       retain_and_null_ptr(led);

        return 0;
-
-err_free:
-       wdata->leds[ops->arg] = NULL;
-       kfree(led);
-       return ret;
 }
```

**However, scope-based cleanup is not always an improvement**, especially when forced onto multi-stage initialization where teardown steps cannot safely run unconditionally.
Even in the `scoped_guard` commit, two queue routines that drop and reacquire locks mid-loop were left with manual lock/unlock calls.

During development, an additional patch I sent titled ("HID: wiimote: wiimote_probe with scoped cleanup") was rightly rejected.
In `wiimote_hid_probe()`, replacing the goto unwind ladder with a single `__free(wiimote_probe_cleanup)` wrapper around `wiimote_destroy()` meant `wiimote_destroy()` could be called on a partially initialized instance, where calling `hid_hw_close()`, `hid_hw_stop()`, or canceling unscheduled work would be invalid.
Supporting that required tracking the initialization state dynamically.
I chose to do it using a `u8 init_state bitmask` embedded in the `struct wiimote_data`.
The `wiimote_destroy()` would then branch on those flags at teardown.

As the maintainer pointed out: "[...] This does not make the code any simpler, does it? IMO, the goto-paths are much easier to read than tracking the state at runtime."
While `__free()` and scoped_guard() excel at self-contained resources and bounded critical sections, a goto ladder already encodes partial initialization order statically in the control flow without extra runtime state to maintain.

## Live in 7.4

After a few rounds of reviews, and the removal of the extra patch I mentioned above, the patch-set was accepted and merged in the Linux Kernel 7.4 release cycle.
All interactions with the maintainers were great. I thank you all.
It was fun!

## Video demo

<script>
  import Video from '#lib/components/Video.svelte';
</script>

<Video slug="wiimote-led-linux-driver" />
