# Inventory v2.1.0 TEST — Multi-Container Counting R1
**Standalone TEST only.** Use synthetic counts. Production and Hub remain unchanged.

## Physical iPhone verification
- [ ] Confirm v2.1.0 TEST and the stamped build identity. Verify existing working data and history.
- [ ] Select 21 oz Lids: enter 23.9 oz → 252 EA. Tap +; weight clears, result stays 252 EA, summary says 1 added, + becomes disabled.
- [ ] Enter 20.8 oz → 452 EA, with no second tap required. Tap + again → same 452 EA with 2 added.
- [ ] Enter 10 EA additional stock → 462 EA. Confirm stock is not repeated for either container.
- [ ] Open the container breakdown; both gross weights and separate 8.8 oz tares are visible.
- [ ] Undo when the weight field is blank: last gross weight is restored, total remains unchanged. Undo while a new weight is entered: confirm only the saved container is removed.
- [ ] Attempt empty, negative, and below-tare additions: + disabled; an invalid current entry cannot be copied.
- [ ] Switch ounces/pounds: saved totals stay unchanged; weigh and add another container in pounds.
- [ ] Verify 21 oz Cups and 32 oz Cups each display +. Weigh multiple containers; expected EA = round(sum of net ounces / calibrated ounces per cup).
- [ ] Verify weight-only product (e.g., Ground Beef): two 56.8 oz gross weighings with 40.8 oz tare result in 2.00 lbs.
- [ ] Verify fry bag mixed box types and milkshake container lid choices: previous recorded tare remains unchanged; additional stock is included once.
- [ ] Verify a zero-tare item (e.g., 20# Bags) has no +; normal single-container counting remains unchanged.
- [ ] Switch items and return; the active weighing and added containers remain isolated.
- [ ] Quick Count: + remains accessible and active item name is visible while keyboard is open. Check Copy & Next, Previous, Next Item, and manual scroll with keyboard.
- [ ] Close/reopen app and confirm both Standard/Quick Count accurately show the same accumulated result. Test offline.
- [ ] Save a synthetic session to History and verify totals and recorded container details; export/restore a full backup in v2.1.0 TEST.
- [ ] Cancel Clear item; verify accumulated counts remain. Confirm Clear item and Start new inventory erase added containers as expected without deleting history or calibration.
- [ ] Confirm normal single-container calculation, themes, calibration and navigation are unchanged.

## Notes
A plus is available whenever the active calibrated tare is positive. Gross weight and the tare used at the time of adding are recorded in ounces; current scale unit and box/lid choice do not retroactively affect them. EA totals round once after adding net weights. Updated factor calibration applies to all net weights. Backups with active added containers are marked format version 2 so older builds reject them instead of silently omitting added counts; v2.1.0 accepts the legacy version 1 backup. Do not restore a multi-container backup in an older Inventory or Hub.
