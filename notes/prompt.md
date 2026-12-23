current active workspace resolving flow:
last_accessed_workspace_id to be stored in localstorage.
read it with appropriate react provider while initial shit after refresh. (each provider should do one set of tasks, no mega provider. just need user provider and workspace provider)
move store.ts shit into the workspace provider states since its workspace specific and delete store.ts, also uninstall zustand.
workspace id is read from local storage -> hit an /active endpoint under workspace with the id (simple get by id) if error then use the listing function to list user's available workspaces and just pick one, any one. this endpoint return should contain both the active wks and separate array of the total available ones (yes include active one here too). workspace object and array of workspace objects. 
then whatever is returned as active, set it's id to localstorage.
on workspace change also its to be done, so in workspace provider in the setactiveworkspace state function make it diddle with localstorage to write it.


onbaording flow:
tracked using isOnboardingComplete in session claims.
so we do need a clean structure of the clerk session claims, and tell me what to set in the clerk dashboard, its currently set as {
	"membership": "{{user.public_metadata.membership}}"
} in claims thing.
so isOnboardingComplete to be enforced by middleware.
ive seen models and agents over fuck this using super complex logic to avoid race conditions, i will skin you alive if you pull any of that shit.
incomplete users roaming on pages they shouldn't be tracked by middleware and sent to /welcome. yes this is our onboarding page "/welcome", "/login" is our sole signup+signin page and "/sso" is the sso page.
when onboarding is complete, (for now just set a button in /welcome that does this) send to /users router route in server which will use clerk admin sdk to set that claim true and after its done, in client sdk issue a token refresh then send to "/dashboard"

onboarding checkpoints:
its not bad to repeat one screen after hard refresh. its bad to skip a screen on hard refresh.
- current screens:
1. user pic + name edit.
2. connect provider.
3. card is created, update card name, set limits, copy code.
4. finish onboarding button completing the thing and router.push("/dashboard")

redirect url tracking:
i know the after signup/signin urls are hardcoded in clerk client sdk but I hate that i dont like that one bit.
after signin/signup we should decide at the /login page before user has even done anything, what page he will be in.
default is "/dashboard" (which will be intentionally handled by middleware if /welcome is needed, we wont hardcode that in /login), or redirect urls can be set in the query params of "/login" page so users who are sent to a certain page and needs to sign in can login and resume work.
so this query params needs to be normalized and read and set as the redirecturl in clerk client sdk. (use <suspense/> wrapping or nextjs starts screaming).
and when some page is denied access due to un-authed (handled in middleware anyway right??) then just send his un-authed ass to /login with the redirect url baked into query params.
this redirect url normalized should be carried forward to "/welcome" page query params too so (all either using router.push or dynamic value in client sdk, no complex bullshit) after onboarding user can be on his way to work.


## middleware rules

route classes:
- auth: `/login`, `/sso`
- onboarding: `/welcome`
- protected: `/dashboard` and everything under it
- public: everything else, no list needed, unknown paths included

| session | onboarding | route | action |
| --- | --- | --- | --- |
| signed out | any | public | allow |
| signed out | any | auth | allow |
| signed out | any | onboarding | `/login`, no redirect_url |
| signed out | any | protected | `/login?redirect_url=<path+search>` |
| signed in | any | auth | app home, no redirect_url |
| signed in | incomplete | onboarding | allow |
| signed in | complete | onboarding | app home, no redirect_url |
| signed in | incomplete | public | allow |
| signed in | complete | public | allow |
| signed in | incomplete | protected | `/welcome?redirect_url=<path+search>` |
| signed in | complete | protected | allow |

redirect_url rules:
- middleware never reads redirect_url to choose a destination, it only writes it when bouncing off a protected route.
- `/login` and `/welcome` read it after auth/onboarding finishes, then navigate there.
- normalize when writing and before using: same-origin path, starts with `/`, no `//`, no backslashes, block `/login`, `/sso`, `/welcome`, fallback to app home.
- include pathname and search, not hash.
- no redirect_url on auth route bounces, onboarding bounces to login, or complete onboarding bounces.
- oauth target is passed with `redirectUrlComplete` from `/login`. `/sso` does not read redirect_url, its only fallback is app home.
- outbound links (mail, invites, shares) are canonical app routes, never `/login?redirect_url=...`.
- default destination everywhere is `NEXT_PUBLIC_APP_HOME_ROUTE` (`/dashboard`).

flow notes:
- signed out on `/welcome` goes to `/login` with no redirect. after login the middleware re-evaluates and sends the user where they belong.
- after onboarding completes, refresh the token with `getToken({ skipCache: true })` before navigating, then push the normalized redirect_url or app home.




---




to normalize for each providers:
- making requests.
- handling response.
- tracking usage per response, (can be returned in different shapes from respective provider or we might have to use our model row price values).
- error handling.
- being a smooth bridge between 3rd party apps and all the providers.
- listing models per provider in our db.



---

prefetch tabs.
better fetch, provider/global state management for better performance.


empty states:
connect more providers.
test drive listed apps.
connect apps.
list your app.
simple infernet logo + muted sm text.
