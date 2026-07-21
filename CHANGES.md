# apps/web — on @ui-halo/ui, notices via Ping

Every UI primitive comes from the published `@ui-halo/ui`. The flows, routing,
mocks and logic are unchanged. Install the library yourself:

```bash
npm install @ui-halo/ui
```

## Notices use Ping

The library replaced the inline `Status` alert with `Ping`, a toast. A toast is
fired when something happens — you don't render it — so:

- `<Ping position="top-center" />` is mounted once in `App.tsx`.
- `src/notify.ts` turns any `ApiError` into a toast. Each page calls it from its
  submit's error handler and passes what the recovery button should do.
- Success notices ("Link sent", "Password changed", "All done") are fired right
  inside the submit task, the moment the request succeeds.

Because the toast is fired from the event, a bad login or a taken email on signup
now shows a Ping every time. Field-level errors (like a weak password) still show
under the input, not as a toast.

## Buttons

`@ui-halo/ui` ships `primary` and `destructive`. The secondary (outlined) and
ghost (text-only) looks live as two named class strings in
`src/components/buttonStyle.ts`, applied to the library `Button` — no wrapper
component, and the call sites read `className={secondaryButton}`.

## Tailwind

`src/styles.css` has `@source "../node_modules/@ui-halo/ui/dist";` because the
published package ships its compiled bundle but not its component source; without
it, the component classes wouldn't be generated.

## Verified
`tsc --noEmit` clean, `vite build` succeeds, and driven in a real headless
browser (dev + StrictMode): wrong login, signup with a taken email, and the
forgot-password success each show the right Ping.

## Not used
`Segment` (a segmented toggle) and `Layer` (a modal) — the auth flows never
needed them. The States page is the natural place to show them if you want.
