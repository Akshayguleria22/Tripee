# Tripee Frontend (client)

This folder contains the current Tripee web frontend.

Stack:
- React 19
- Vite 7
- React Router 7
- Tailwind CSS v4 (`@tailwindcss/vite`)
- Framer Motion
- Recharts
- React Query
- Axios
- React Hot Toast

---

## Run

```bash
npm install
npm run dev
```

Build:

```bash
npm run build
```

Preview build:

```bash
npm run preview
```

---

## Environment

- `VITE_API_URL`
  - production example: `https://tripee-api.onrender.com/api/v1`

---

## App structure

Entry point: `src/main.jsx`

Provider order:
1. `QueryClientProvider`
2. `BrowserRouter`
3. `ThemeProvider`
4. `AuthProvider`
5. `App`

`App.jsx` contains:
- fixed `Navbar`
- route switch with `AnimatePresence`
- `ProtectedRoute` for authenticated pages

---

## Routes

| Route | Access | Component |
|---|---|---|
| `/` | Public | `Home` |
| `/login` | Public | `Login` |
| `/register` | Public | `Register` |
| `/explore` | Public | `Explore` |
| `/places` | Auth | `Places` |
| `/visual-search` | Auth | `VisualSearch` |
| `/my-trips` | Auth | `MyTrips` |
| `/favorites` | Auth | `Favorites` |
| `/profile` | Auth | `Profile` |
| `/settings` | Auth | `Settings` |

Note: `/forgot-password` UI link exists in `Login.jsx` but route is not currently registered.

---

## Page composition

### `Home.jsx`
- `PageTransition`
- `GlassCard`
- Hero + features + stats + CTA sections

### `Login.jsx`
- `GlassCard`, `InputField`, `Button`
- uses `useAuth().login`

### `Register.jsx`
- `GlassCard`, `InputField`, `Button`
- uses `useAuth().register`

### `Explore.jsx`
- `PageTransition`
- `DestinationCard`, `LoadingSkeleton`
- search + category chips + local favorites integration

### `Places.jsx`
- `PageTransition`
- `InputField`, `Button`, `GlassCard`, `LoadingSkeleton`

### `VisualSearch.jsx`
- `PageTransition`
- `GlassCard`, `Button`, `LoadingSkeleton`
- drag/drop image input and visual result cards

### `MyTrips.jsx`
- `PageTransition`
- `ChartCard`, `BudgetMeter`, `TripAccordion`, `Modal`, `InputField`, `Button`, `GlassCard`, `LoadingSkeleton`
- Recharts pie chart budget breakdown

### `Favorites.jsx`
- `PageTransition`
- `GlassCard`, `Button`, `LoadingSkeleton`
- localStorage key: `favoriteArtifactIds`

### `Profile.jsx`
- `PageTransition`
- `GlassCard`, `Button`

### `Settings.jsx`
- `PageTransition`
- `GlassCard`, `Button`, `ThemeSwitcher`

---

## Shared UI components (`src/components/ui`)

- `Button`
- `GlassCard`
- `DestinationCard`
- `InputField`
- `LoadingSkeleton`
- `Modal`
- `ThemeSwitcher`
- `BudgetMeter`
- `TripAccordion`
- `ChartCard`

Barrel export file: `src/components/ui/index.js`

---

## Styling and theming

Global stylesheet: `src/index.css`

- Tailwind v4 import + `@source`
- Theme token sets:
  - `dark`
  - `light`
  - `beach`
  - `mountain`
- CSS variables drive colors, glass surfaces, gradients, shadows

Theme context: `src/context/ThemeContext.jsx`

---

## API client layer

File: `src/services/api.js`

Exports:
- `authAPI`
- `artifactAPI`
- `imageAPI`
- `tripAPI`
- `placeAPI`
- `reviewAPI`
- `adminAPI`

Axios interceptors include:
- bearer token injection from localStorage
- refresh-token flow on `401`

---

## Auth state

File: `src/context/AuthContext.jsx`

Provides:
- `user`
- `loading`
- `isAuthenticated`
- `login(email, password)`
- `register(name, email, password)`
- `logout()`
- `updateUser(partial)`

Storage keys:
- `accessToken`
- `refreshToken`
- `user`
- `tripee-theme`
- `favoriteArtifactIds`
