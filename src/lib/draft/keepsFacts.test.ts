import { expect, it } from "vitest";
import { everydayWords, keepsFacts } from "./keepsFacts";

const story = "The lamp helps you wake up. It works with a phone, and people love it.";
const keeps = (before: string, after: string) => keepsFacts(before, after, everydayWords([story, before]));

it.each([
    ["The lamp is super light.", "The lamp is light."],
    ["Empower people to rest.", "Help people to rest."],
    ["Northfold empowers people for 30 hours.", "Northfold helps people for 30 hours."],
    ["It will revolutionize [PRICE] mornings.", "It will change [PRICE] mornings."],
])("allows %j to become %j", (before, after) => {
    expect(keeps(before, after)).toBe(true);
});

it.each([
    ["a placeholder", "It costs [PRICE].", "It costs less."],
    ["a placeholder's words", "It starts [DATE].", "It starts [DAY]."],
    ["a number", "It lasts 30 hours.", "It lasts 40 hours."],
    ["a unit", "It lasts 30 hours.", "It lasts 30 days."],
    ["a price", "It costs $49.", "It costs €49."],
    ["a number in words", "It pairs in two taps.", "It pairs in a tap."],
    ["a name", "People in Austin love it.", "People in Texas love it."],
    ["a name at the start", "Maya wakes up slowly.", "She wakes up slowly."],
    ["a new name", "It works with a phone.", "It works with an iPhone."],
    ["a quote", "She called it “super calm” at night.", "She called it “calm” at night."],
    ["a limit", "It lasts up to a week.", "It lasts a week."],
    ["a negative", "It doesn’t need a phone.", "It needs a phone."],
])("doesn't allow a change to %s", (_, before, after) => {
    expect(keeps(before, after)).toBe(false);
});
