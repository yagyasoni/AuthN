// The library Button ships two looks: "primary" and "destructive". The app also
// needs a quieter secondary button (outlined) and a ghost button (text only) for
// things like "Resend link" or "Sign out". These class strings give the library
// Button those two looks, so we never define a new button component.
//
// The data-[loading=true] bit just keeps the secondary button from turning dark
// while it's loading, which is the primary button's behaviour, not ours.

export const secondaryButton =
  "border border-line bg-surface text-ink hover:bg-canvas data-[loading=true]:bg-surface";

export const ghostButton =
  "bg-transparent text-ink hover:bg-canvas disabled:bg-transparent";
