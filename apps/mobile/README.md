# COD Stats Mobile App

Expo / React Native player lookup and statistics dashboard.

## Create the local Expo project

This folder contains the app screen and Expo configuration. From the repository root, install the Expo SDK dependencies using the SDK version selected by the Expo tooling:

```powershell
cd apps/mobile
npm install
npx expo install --fix
npx expo-doctor
```

If this checkout does not yet contain a generated Expo package manifest, initialize the project with the blank TypeScript template in a temporary folder, then bring its generated `package.json`, `tsconfig.json`, and lockfile into this folder. Keep the supplied `App.tsx` and `app.json`.

## API connection

Create `.env` in this folder:

```env
EXPO_PUBLIC_API_URL=http://YOUR_COMPUTER_LAN_IP:3000
```

Use your computer's LAN IPv4 address (for example, the address shown by `ipconfig`), not `localhost`, when testing on a physical iPhone. Your phone and development computer must be on the same Wi-Fi network.

Start the API from `apps/api`:

```powershell
npm run dev
```

Start the mobile app from `apps/mobile`:

```powershell
npx expo start
```

Scan the QR code with Expo Go.

The screen calls:
- `GET /health`
- `GET /api/games`
- `GET /api/players/:username`
- `GET /api/players/:username/matches?game=:slug`

The dashboard calculates K/D and win rate from the aggregate values returned by the API. It does not fabricate stats when the database has no matching records.
