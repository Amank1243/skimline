# Skimline

Skimline is a skimboarding conditions app for Southern California beaches, built as the semester project for CPSC-449: Web Back-End Engineering.

Surf forecast sites are built for surfers. Skimboarders care about different things: where the tide is on a particular beach, small shorebreak waves that break close together, and calm wind. Skimline combines live tide, wave and weather data into an hour-by-hour **skim score from 0 to 10** for each beach, shows the best time to go today, and lets skimboarders post session reports that appear live for everyone viewing that beach.

**Live site:** https://skimline.onrender.com/

## Team members

- **Aman Khajuria** ([Amank1243](https://github.com/Amank1243)): solo project.

Note: some early commits are authored as "Anish". They were made on a family member's laptop while I was in India. This is still my own work.

## Features

- **Skim score:** for every hour of today, each beach gets a score from 0 to 10, combining:

  | Factor | Weight | Best when |
  |---|---|---|
  | Tide | 40% | The tide is in the beach's ideal range (`low`, `low-mid`, `mid`, `mid-high` or `high`) |
  | Waves | 30% | Shorebreak is 2–5 ft (half the weight) with a short period, 8 s or less (the other half) |
  | Wind | 20% | 3 mph or less (scores 0 at 15 mph) |
  | Weather | 10% | Clear skies with no chance of rain |

  Tide labels are relative to **each day's** tide range, split into thirds, so a `mid` beach is scored correctly on days with big or small tide swings.
- **Best window:** the stretch of daylight hours in a row that all score 7 or higher, with the highest average.
- **Session reports:** signed-in users rate a session from 1 to 10 and add a comment. They can edit and delete their own reports.
- **Live updates:** new, edited and deleted reports appear instantly for everyone viewing that beach, without refreshing (Socket.IO).
- **Admin tools:** admins add, edit and delete beaches, and can delete any user's report.

## Tech stack

| Layer | Technology |
|---|---|
| Runtime / framework | Node.js 20+, Express 5 |
| Database | MongoDB with Mongoose |
| Authentication | Clerk (`@clerk/express`) |
| Real-time | Socket.IO |
| HTTP client | Axios |
| Frontend | Plain HTML and JavaScript, served by Express from `public/` |
| Hosting | Render (app), MongoDB Atlas (database) |

## APIs used

| API | Type | Used for |
|---|---|---|
| [NOAA Tides & Currents](https://api.tidesandcurrents.noaa.gov/api/prod/) | Public, no key | Hourly and high/low tide predictions for each beach's tide station |
| [Open-Meteo Marine](https://open-meteo.com/en/docs/marine-weather-api) | Public, no key | Hourly wave height and wave period |
| [WeatherAPI](https://www.weatherapi.com/docs/) | Public, API key | Hourly wind, cloud cover, chance of rain and daylight |
| Skimline API (this project) | **Private**, Clerk JWT | Reports and beach management. Writes require a signed-in user, and beach changes require the admin role |
| [Clerk](https://clerk.com/docs) | Third-party auth | Sign-in, sessions and user profiles |

The three data APIs are called at the same time for every conditions request, and their hourly data is matched up by local time before scoring (`services/skimScoreService.js`).

## Database and data model

MongoDB, using Mongoose models in `models/`:

| Model | Fields | Notes |
|---|---|---|
| **Beach** | `name`, `city`, `state`, `lat`, `lon`, `noaaStation`, `idealTide`, `description` | `idealTide` is one of `low`, `low-mid`, `mid`, `mid-high`, `high`. `noaaStation` is a 7-digit NOAA station ID |
| **User** | `clerkId`, `email`, `displayName`, `role` | Created or updated from Clerk on every sign-in. `role` is `user` or `admin` |
| **Report** | `beach` → Beach, `user` → User, `rating` (1–10), `comment` | Public lists show only the author's `displayName`, never their email |

**CRUD:**
- Beaches: create, read, update and delete (admin only for writes).
- Reports: create, read, update and delete (the author owns their reports; admins can also delete any).
- Users: created and updated through the sync route.

Deleting a beach also deletes its reports.

**Real-time:** after every report change, the server sends a `report:created`, `report:updated` or `report:deleted` event to a Socket.IO room for that beach (`config/socket.js`). Each browser joins the room of the beach it is viewing.

## Authentication and authorization

- **Authentication:** users sign in with Clerk in the browser. Every API request from the frontend sends the Clerk session token as `Authorization: Bearer <token>`, and `clerkMiddleware()` verifies it on the server. After sign-in, `POST /api/users/sync` creates or updates the user's MongoDB profile.
- **Authorization (RBAC):** route middleware in `middleware/auth.js`:
  - `requireUser`: the request must have a valid Clerk session (otherwise `401`).
  - `loadUser`: loads the user's MongoDB profile, including their role.
  - `requireAdmin`: the user's role must be `admin` (otherwise `403`).
- **Ownership:** for reports, the controller also checks that the user wrote the report (edit), or wrote it or is an admin (delete).

| Action | Visitor | User | Admin |
|---|---|---|---|
| View beaches, conditions and reports | ✓ | ✓ | ✓ |
| Post a report | | ✓ | ✓ |
| Edit a report | | own | own |
| Delete a report | | own | any |
| Add, edit or delete beaches | | | ✓ |

New users always start with the `user` role. An admin is made by changing `role` to `"admin"` on their document in MongoDB.

Secrets (API keys, the Clerk secret key and the database URI) are read from environment variables and are never committed. `.env` is in `.gitignore`. The Clerk *publishable* key in `public/index.html` is designed to be public.

## Environment variables

Create a `.env` file in the project root:

```
MONGODB_URI=mongodb://127.0.0.1:27017/Skimline
WEATHER_API_KEY=your_weatherapi_key
CLERK_PUBLISHABLE_KEY=pk_test_...
CLERK_SECRET_KEY=sk_test_...
```

| Variable | Where to get it |
|---|---|
| `MONGODB_URI` | A local MongoDB or a MongoDB Atlas connection string |
| `WEATHER_API_KEY` | A free account at weatherapi.com |
| `CLERK_PUBLISHABLE_KEY`, `CLERK_SECRET_KEY` | Clerk dashboard → API Keys |
| `PORT` | Optional; defaults to 3000. Hosting platforms set it automatically |

## Running locally

Requirements: Node.js 20+, and MongoDB (local or Atlas).

```bash
git clone https://github.com/Amank1243/skimline.git
cd skimline
npm install
# create .env as shown above
npm run dev      # auto-restarts on changes (or: npm start)
```

Open http://localhost:3000. To use the admin tools, sign in once, then set your user's `role` to `"admin"` in the `users` collection.

The database starts empty. Add beaches through the admin panel. A beach needs `lat`, `lon`, `noaaStation` and `idealTide` before its conditions can be scored.

## Deployment

- **App:** Render web service. Build command `npm install`, start command `npm start`, with the environment variables above set in Render.
- **Database:** MongoDB Atlas (free tier).
- **URL:** https://skimline.onrender.com/

Every push to `main` redeploys automatically.

## API endpoints

Write routes need `Authorization: Bearer <Clerk session token>`.

| Method | Endpoint | Access | Description |
|---|---|---|---|
| GET | `/api/beaches` | Public | List all beaches |
| POST | `/api/beaches` | Admin | Create a beach |
| PUT | `/api/beaches/:id` | Admin | Update a beach |
| DELETE | `/api/beaches/:id` | Admin | Delete a beach and its reports |
| GET | `/api/beaches/:id/conditions` | Public | Today's hourly skim scores, a breakdown of each factor, and the best window |
| GET | `/api/beaches/:id/reports` | Public | The 50 newest reports for a beach |
| POST | `/api/beaches/:id/reports` | User | Post a report `{ rating, comment }` |
| PUT | `/api/reports/:id` | Author | Edit a report `{ rating, comment }` |
| DELETE | `/api/reports/:id` | Author or admin | Delete a report |
| POST | `/api/users/sync` | User | Create or update the signed-in user's profile from Clerk |
| GET | `/api/users/me` | User | The signed-in user's profile |
| GET | `/api/tides?station=&interval=hilo\|h` | Public | Raw NOAA tide predictions for today |
| GET | `/api/weather?city=` | Public | Current weather for a city |

**Socket.IO events:** the client sends `watchBeach` with a beach ID. The server sends `report:created`, `report:updated` (with the report) and `report:deleted` (with `{ id }`).

## Project structure

```
server.js            App setup: middleware, routers, DB connection, Socket.IO
config/              db.js (MongoDB connection), socket.js (Socket.IO rooms and events)
routes/              URL → middleware → controller
controllers/         Request handling and validation
services/            External API calls (NOAA, Open-Meteo, WeatherAPI) and skim score logic
middleware/auth.js   requireUser, loadUser, requireAdmin
models/              Beach, User, Report
public/              Frontend (index.html, script.js, auth.js)
```

## Known limitations

- **No beach slope.** A steep beach matters for skimboarding, but no API or dataset provides accurate, current beach slope, so it isn't part of the score.
- **Today only.** Conditions cover the current day, with no multi-day forecast.
- **Hourly resolution.** Scores are per hour, so a short ideal tide window between hours can be missed.
- **Tide stations are shared.** Nearby beaches use the closest NOAA station, so their tide data is the same; their ideal tide labels are what tell them apart.
- **Admins are made by hand.** There is no in-app way to promote a user; their role is changed in MongoDB.
- **Clerk development keys.** The deployed site shows Clerk's "Development mode" label. Production keys need a custom domain.
- **Cold starts.** Render's free plan sleeps after 15 minutes without traffic, so the first request after that takes about a minute.
- **Minimal frontend.** The interface is intentionally barebones. The focus of the project is the backend.
