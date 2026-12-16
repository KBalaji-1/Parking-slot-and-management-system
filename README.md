# ParkEase - Parking Slot Management

ParkEase is a full-stack parking discovery and reservation starter project. Drivers can search parking facilities, check availability for a time window, and reserve a space. Operators can build on the backend to manage facilities, pricing, and reservations.

## Technology stack

| Area | Technology |
| --- | --- |
| Backend | Java 21, Spring Boot 3, Spring Web, Spring Data JPA, Jakarta Validation |
| Frontend | React, TypeScript, Vite |
| Local database | H2 (file-backed, created automatically) |
| Deployment database | PostgreSQL |
| API style | JSON over REST |

## Features in this starter

- Search ParkEase parking by city or facility name, and discover OpenStreetMap parking locations worldwide by area, city, or place name.
- Show live availability only for ParkEase facilities; public map listings do not provide live slot counts and cannot be reserved in ParkEase.
- Set a start and end time and see availability for that time window.
- See facility address, hourly price in Indian rupees (INR), accessible spaces, and EV charging spaces.
- Reserve a space with a name and vehicle plate.
- Prevent overbooking by serializing reservations for each facility and checking overlapping active bookings.
- Cancel a reservation to release its space.
- Calculate the booking price from the selected duration and hourly rate.
- Open Google Maps driving directions from the browser's current location to the selected or booked parking facility.
- Use a mock payment step with a scannable demo QR and simulated success; it does not process payments.
- View ongoing, completed, and cancelled bookings by searching with the vehicle plate.
- Seed sample parking facilities automatically on first startup.
- Responsive driver-facing website with booking confirmation and error states.

## How it works

1. The React website requests available facilities from `GET /api/parking-lots` for the chosen time range. Submitting a location search also geocodes the place with OpenStreetMap Nominatim and finds mapped parking facilities within 5 km using the Overpass API.
2. The Spring Boot API counts active reservations that overlap that range and returns each facility's remaining spaces.
3. The driver enters their name and vehicle plate, then continues to the demo checkout. The QR contains only a ParkEase demo reference; it is not a UPI QR and cannot transfer money.
4. Choosing **Simulate payment success** asks the API to lock the facility, check availability again, calculate the INR amount, and save the reservation. The lock and second availability check prevent simultaneous requests from overbooking a facility.
5. After payment simulation succeeds, a completion dialog shows the reservation and offers directions from the browser's current location. Google Maps opens immediately with the parking destination; if the browser grants location access, the route updates to use the current location. If location is unavailable or denied, destination directions remain open. The **My bookings** view looks up reservations by vehicle plate and separates ongoing, completed, and cancelled bookings. A reservation is considered completed after its end time.
6. A cancellation changes the reservation status and makes that capacity available to later searches.
7. Spring Data JPA stores facilities and reservations in H2 locally. The sample dataset includes Bengaluru, Delhi, Mumbai, Chennai, Hyderabad, Kolkata, Jaipur, and Lucknow. Existing sample parking entries are updated to Indian cities on startup. Set datasource environment variables to use PostgreSQL instead.

OpenStreetMap search results are community-mapped locations, not ParkEase inventory. Their live availability and reservation status are unknown; only ParkEase facilities show bookable availability. Search is submitted explicitly (not as-you-type) and public map data is attributed to OpenStreetMap contributors.

## Run locally

Requirements: Java 21+, Maven 3.9+, Node.js 20.19+ (or 22.12+), and npm.

### 1. Start the API

```powershell
cd backend
mvn spring-boot:run
```

The API starts at `http://localhost:8080`.

### 2. Start the website

In a second terminal:

```powershell
cd frontend
npm install
npm run dev
```

Open the URL printed by Vite (normally `http://localhost:5173`). Vite proxies `/api` requests to the Spring Boot API.

## Use PostgreSQL

The default profile uses a local H2 file so the project works without installing a database server. To use PostgreSQL, create a database and set:

```powershell
$env:SPRING_DATASOURCE_URL = "jdbc:postgresql://localhost:5432/parkease"
$env:SPRING_DATASOURCE_USERNAME = "postgres"
$env:SPRING_DATASOURCE_PASSWORD = "your-local-password"
```

Then start the API as above. The PostgreSQL driver is included in the backend dependencies. Do not commit real credentials; use environment variables or a secrets manager.

## Deploy a public demo with Render

The root `Dockerfile` builds the React frontend and Spring Boot API into one service, and `render.yaml` defines that service plus a PostgreSQL database. To publish it:

1. Push this repository to GitHub.
2. In Render, choose **New → Blueprint**, connect this repository, and apply the `render.yaml` configuration.
3. Wait for the build and deploy to finish, then open the public `onrender.com` URL shown for the `parkease-demo` service.
4. Copy the public URL from Render and share it directly or add it to this README. Do not share the localhost link.

The Blueprint uses Render's free web-service and PostgreSQL plans. Free web services can sleep when idle, and free PostgreSQL databases expire after 30 days ([Render free plan limits](https://render.com/docs/free)); review the current limits and pricing before deploying, and select paid plans if you need persistent data or an always-on service. This is a public demo with no user authentication: reservations are stored in its database and can be looked up by vehicle plate. Use fake names and vehicle plates only. The checkout is simulated and never processes payments; do not use this as a production parking or payment service.

## API overview

| Method | Endpoint | Purpose |
| --- | --- | --- |
| `GET` | `/api/parking-lots?startsAt=...&endsAt=...` | List facilities and availability for a time window |
| `POST` | `/api/reservations` | Create a reservation |
| `GET` | `/api/reservations?vehiclePlate=...` | List ongoing, completed, and cancelled bookings for a plate |
| `POST` | `/api/reservations/{id}/cancel` | Cancel a reservation |

Reservation request example:

```json
{
  "parkingLotId": 1,
  "customerName": "Alex",
  "vehiclePlate": "ABC-123",
  "startsAt": "2026-12-15T10:00:00",
  "endsAt": "2026-12-15T12:00:00"
}
```

Times are local date-times without a timezone in this starter; a production booking system should define its timezone policy explicitly.

## Project layout

```text
backend/     Spring Boot API, domain model, persistence, and sample data
frontend/    React + TypeScript driver website
README.md    Setup, workflow, stack, features, and API notes
```

## Next steps

- Add accounts, operator authentication, and role-based access.
- Build operator tools for facilities, individual spaces, and pricing schedules.
- Add payment-provider integration and receipts.
- Add booking history, waitlists, notifications, and operator analytics.
- Add integration tests, database migrations, and production deployment configuration.

The payment QR and success action are demo-only simulations, not a real payment integration. Booking lookup uses a vehicle plate rather than account authentication; add secure user accounts before production. This repository is an initial working foundation, not a production-ready parking or payment platform.

## Open the local website

After cloning the repository, install the frontend dependencies and start both the API and frontend using the commands under **Run locally**. Then click [Open ParkEase locally](http://127.0.0.1:5173/).

`127.0.0.1` is the loopback address for the computer opening the link, not a public website IP. It works only on that computer while both local servers are running. Visitors can use the deployed `onrender.com` link after you deploy the public demo with Render.
