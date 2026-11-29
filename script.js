
// ============================================
// RIDO TAXI - TAXI BOOKING MANAGEMENT SYSTEM
// ============================================

// STORAGE

const STORAGE = {
    drivers: "rido_drivers",
    vehicles: "rido_vehicles",
    bookings: "rido_bookings"
};

function loadData(key) {
    try {
        return JSON.parse(localStorage.getItem(key)) || [];
    } catch {
        return [];
    }
}

let drivers = loadData(STORAGE.drivers);
let vehicles = loadData(STORAGE.vehicles);
let bookings = loadData(STORAGE.bookings);

function saveData() {
    localStorage.setItem(STORAGE.drivers, JSON.stringify(drivers));
    localStorage.setItem(STORAGE.vehicles, JSON.stringify(vehicles));
    localStorage.setItem(STORAGE.bookings, JSON.stringify(bookings));
}

function escapeHTML(value) {
    return String(value ?? "").replace(/[&<>"']/g, char => ({
        "&": "&amp;",
        "<": "&lt;",
        ">": "&gt;",
        '"': "&quot;",
        "'": "&#39;"
    })[char]);
}

function money(value) {
    return "₹" + Number(value || 0).toFixed(2);
}

function makeID(prefix) {
    return prefix + Date.now().toString().slice(-8) +
        Math.floor(Math.random() * 90 + 10);
}

// ============================================
// NAVIGATION
// ============================================

const menuToggle = document.getElementById("menuToggle");
const navigation = document.getElementById("navigation");

menuToggle.addEventListener("click", () => {
    navigation.classList.toggle("active");
});

document.querySelectorAll("nav a").forEach(link => {
    link.addEventListener("click", () => {
        navigation.classList.remove("active");
    });
});

// ============================================
// DRIVER REGISTRATION
// ============================================

document.getElementById("driverForm").addEventListener("submit", event => {
    event.preventDefault();

    const name = document.getElementById("driverName").value.trim();
    const phone = document.getElementById("driverPhone").value.trim();
    const license = document.getElementById("driverLicense").value.trim();
    const availability = document.getElementById("driverAvailability").value;

    if (!name || !phone || !license) {
        alert("Please complete all driver details.");
        return;
    }

    if (!/^[0-9]{10}$/.test(phone)) {
        alert("Enter a valid 10-digit phone number.");
        return;
    }

    if (drivers.some(d => d.license.toLowerCase() === license.toLowerCase())) {
        alert("This driving licence is already registered.");
        return;
    }

    drivers.push({
        id: makeID("D"),
        name,
        phone,
        license,
        availability
    });

    saveData();
    event.target.reset();
    renderAll();

    alert("Driver registered successfully!");
});

// DELETE DRIVER

document.getElementById("driverTable").addEventListener("click", event => {
    const button = event.target.closest("[data-delete-driver]");
    if (!button) return;

    const id = button.dataset.deleteDriver;

    if (bookings.some(b => b.driverID === id && b.status === "Booked")) {
        alert("This driver has an active booking. Complete or cancel it first.");
        return;
    }

    if (!confirm("Delete this driver?")) return;

    drivers = drivers.filter(d => d.id !== id);
    saveData();
    renderAll();
});

// ============================================
// VEHICLE MANAGEMENT
// ============================================

document.getElementById("vehicleForm").addEventListener("submit", event => {
    event.preventDefault();

    const model = document.getElementById("vehicleModel").value.trim();
    const number = document.getElementById("vehicleNumber").value.trim().toUpperCase();
    const category = document.getElementById("vehicleCategory").value;
    const rate = Number(document.getElementById("vehicleRate").value);

    if (!model || !number || !Number.isFinite(rate) || rate <= 0) {
        alert("Please enter valid vehicle details and rate.");
        return;
    }

    if (vehicles.some(v => v.number.toLowerCase() === number.toLowerCase())) {
        alert("This vehicle number is already registered.");
        return;
    }

    vehicles.push({
        id: makeID("V"),
        model,
        number,
        category,
        rate
    });

    saveData();
    event.target.reset();
    renderAll();

    alert("Vehicle added successfully!");
});

// DELETE VEHICLE

document.getElementById("vehicleTable").addEventListener("click", event => {
    const button = event.target.closest("[data-delete-vehicle]");
    if (!button) return;

    const id = button.dataset.deleteVehicle;

    if (bookings.some(b => b.vehicleID === id && b.status === "Booked")) {
        alert("This vehicle has an active booking.");
        return;
    }

    if (!confirm("Delete this vehicle?")) return;

    vehicles = vehicles.filter(v => v.id !== id);
    saveData();
    renderAll();
});

// ============================================
// DISTANCE CALCULATOR
// ============================================

const distanceInput = document.getElementById("distance");
const distanceStatus = document.getElementById("distanceStatus");
const distanceButton = document.getElementById("calculateDistance");

function getLocationName(place) {
    return place.trim() + ", Tamil Nadu, India";
}

distanceButton.addEventListener("click", async () => {
    const from = document.getElementById("pickup").value.trim();
    const to = document.getElementById("destination").value.trim();

    if (!from || !to) {
        alert("Please enter both pickup and destination.");
        return;
    }

    if (from.toLowerCase() === to.toLowerCase()) {
        alert("Pickup and destination cannot be the same.");
        return;
    }

    distanceButton.disabled = true;
    distanceButton.textContent = "Calculating...";
    distanceStatus.textContent = "Finding locations and calculating road distance...";

    try {
        // Find geographical coordinates using OpenStreetMap

        async function geocode(place) {
            const url = "https://nominatim.openstreetmap.org/search?format=json&limit=1&q=" +
                encodeURIComponent(getLocationName(place));

            const response = await fetch(url);

            if (!response.ok) {
                throw new Error("Location search failed.");
            }

            const results = await response.json();

            if (!results.length) {
                throw new Error("Location not found: " + place);
            }

            return {
                lat: Number(results[0].lat),
                lon: Number(results[0].lon)
            };
        }

        const start = await geocode(from);

        // Small delay between location searches
        await new Promise(resolve => setTimeout(resolve, 1100));

        const end = await geocode(to);

        // Get actual road route from OSRM

        const routeURL =
            `https://router.project-osrm.org/route/v1/driving/` +
            `${start.lon},${start.lat};${end.lon},${end.lat}` +
            `?overview=false`;

        const routeResponse = await fetch(routeURL);

        if (!routeResponse.ok) {
            throw new Error("Road route service unavailable.");
        }

        const routeData = await routeResponse.json();

        if (routeData.code !== "Ok" || !routeData.routes.length) {
            throw new Error("Unable to find a driving route.");
        }

        const kilometres = routeData.routes[0].distance / 1000;

        distanceInput.value = kilometres.toFixed(1);

        distanceStatus.textContent =
            `Estimated road distance: ${kilometres.toFixed(1)} KM`;

        updateFare();

    } catch (error) {
        distanceStatus.textContent =
            "Automatic calculation unavailable. Please enter the distance manually.";

        alert(error.message + "\n\nYou can enter the kilometres manually.");
    } finally {
        distanceButton.disabled = false;
        distanceButton.textContent = "Calculate Road Distance";
    }
});

// ============================================
// FARE CALCULATION
// ============================================

function getFareDetails() {
    const km = Number(distanceInput.value);
    const vehicleID = document.getElementById("bookingVehicle").value;
    const extra = Number(document.getElementById("extraCharge").value || 0);

    const vehicle = vehicles.find(v => v.id === vehicleID);

    if (!vehicle || !Number.isFinite(km) || km <= 0 ||
        !Number.isFinite(extra) || extra < 0) {
        return null;
    }

    const travelFare = km * vehicle.rate;
    const total = travelFare + extra;

    return {
        km,
        rate: vehicle.rate,
        extra,
        travelFare,
        total,
        vehicle
    };
}

function updateFare() {
    const result = getFareDetails();

    if (!result) {
        document.getElementById("fareDisplay").textContent = "₹0.00";
        document.getElementById("fareBreakdown").textContent =
            "Enter distance and select a vehicle.";
        return;
    }

    document.getElementById("fareDisplay").textContent =
        money(result.total);

    document.getElementById("fareBreakdown").textContent =
        `${result.km} KM × ${money(result.rate)} + ${money(result.extra)} additional charges`;
}

document.getElementById("calculateFare").addEventListener("click", () => {
    const result = getFareDetails();

    if (!result) {
        alert("Enter a valid distance and select a vehicle.");
        return;
    }

    updateFare();
    alert("Estimated fare: " + money(result.total));
});

["distance", "extraCharge", "bookingVehicle"].forEach(id => {
    document.getElementById(id).addEventListener("input", updateFare);
    document.getElementById(id).addEventListener("change", updateFare);
});

// ============================================
// CUSTOMER BOOKING
// ============================================

document.getElementById("bookingForm").addEventListener("submit", event => {
    event.preventDefault();

    const name = document.getElementById("customerName").value.trim();
    const phone = document.getElementById("customerPhone").value.trim();
    const pickup = document.getElementById("pickup").value.trim();
    const destination = document.getElementById("destination").value.trim();
    const date = document.getElementById("bookingDate").value;
    const driverID = document.getElementById("bookingDriver").value;
    const vehicleID = document.getElementById("bookingVehicle").value;

    const fare = getFareDetails();

    if (!/^[0-9]{10}$/.test(phone)) {
        alert("Enter a valid 10-digit customer phone number.");
        return;
    }

    if (!fare) {
        alert("Please enter a valid distance and select a vehicle.");
        return;
    }

    if (!date) {
        alert("Please select a booking date.");
        return;
    }

    if (new Date(date + "T00:00:00") <
        new Date(new Date().toDateString())) {
        alert("Booking date cannot be in the past.");
        return;
    }

    if (pickup.toLowerCase() === destination.toLowerCase()) {
        alert("Pickup and destination cannot be the same.");
        return;
    }

    const driver = drivers.find(d => d.id === driverID);
    const vehicle = vehicles.find(v => v.id === vehicleID);

    if (!driver || !vehicle) {
        alert("Please register and select a valid driver and vehicle.");
        return;
    }

    if (driver.availability !== "Available") {
        alert("Selected driver is unavailable.");
        return;
    }

    if (bookings.some(b =>
        b.status === "Booked" &&
        (b.driverID === driverID || b.vehicleID === vehicleID) &&
        b.date === date
    )) {
        alert("The selected driver or vehicle already has a booking on this date.");
        return;
    }

    const booking = {
        id: makeID("B"),
        customer: name,
        phone,
        pickup,
        destination,
        distance: fare.km,
        extraCharge: fare.extra,
        rate: fare.rate,
        fare: fare.total,
        driverID,
        driverName: driver.name,
        vehicleID,
        vehicleName: vehicle.model,
        vehicleNumber: vehicle.number,
        category: vehicle.category,
        date,
        status: "Booked"
    };

    bookings.push(booking);

    saveData();
    event.target.reset();

    document.getElementById("bookingDate").value = getToday();

    renderAll();

    alert(
        "Booking confirmed successfully!\n" +
        "Booking ID: " + booking.id + "\n" +
        "Distance: " + booking.distance + " KM\n" +
        "Total Fare: " + money(booking.fare)
    );

    document.getElementById("fareDisplay").textContent = "₹0.00";
    document.getElementById("fareBreakdown").textContent =
        "Distance × Vehicle rate + Extra charges";

    document.getElementById("distanceStatus").textContent =
        "Enter your pickup and destination first.";
});

// ============================================
// TRIP HISTORY AND STATUS
// ============================================

document.getElementById("historyTable").addEventListener("click", event => {
    const button = event.target.closest("[data-booking-action]");
    if (!button) return;

    const id = button.dataset.id;
    const action = button.dataset.bookingAction;

    const booking = bookings.find(b => b.id === id);

    if (!booking || booking.status !== "Booked") return;

    if (action === "complete") {
        if (!confirm("Mark this trip as completed?")) return;
        booking.status = "Completed";
    }

    if (action === "cancel") {
        if (!confirm("Cancel this booking?")) return;
        booking.status = "Cancelled";
    }

    saveData();
    renderAll();
});

// ============================================
// TODAY'S DATE
// ============================================

function getToday() {
    const now = new Date();
    const localDate = new Date(
        now.getTime() - now.getTimezoneOffset() * 60000
    );
    return localDate.toISOString().split("T")[0];
}

document.getElementById("bookingDate").value = getToday();

// ============================================
// RENDER DRIVER TABLE
// ============================================

function renderDrivers() {
    const table = document.getElementById("driverTable");

    if (!drivers.length) {
        table.innerHTML =
            `<tr><td colspan="6" class="empty-message">No drivers registered yet.</td></tr>`;
    } else {
        table.innerHTML = drivers.map(d => `
            <tr>
                <td>${escapeHTML(d.id)}</td>
                <td>${escapeHTML(d.name)}</td>
                <td>${escapeHTML(d.phone)}</td>
                <td>${escapeHTML(d.license)}</td>
                <td><span class="status-badge">${escapeHTML(d.availability)}</span></td>
                <td>
                    <button class="action-btn delete-btn"
                        data-delete-driver="${escapeHTML(d.id)}">Delete</button>
                </td>
            </tr>
        `).join("");
    }

    const select = document.getElementById("bookingDriver");
    const selected = select.value;

    select.innerHTML = '<option value="">Select Driver</option>' +
        drivers.map(d => `
            <option value="${escapeHTML(d.id)}"
                ${d.availability !== "Available" ? "disabled" : ""}
                ${d.id === selected ? "selected" : ""}>
                ${escapeHTML(d.name)} (${escapeHTML(d.id)}) - ${escapeHTML(d.availability)}
            </option>
        `).join("");
}

// ============================================
// RENDER VEHICLE TABLE
// ============================================

function renderVehicles() {
    const table = document.getElementById("vehicleTable");

    if (!vehicles.length) {
        table.innerHTML =
            `<tr><td colspan="6" class="empty-message">No vehicles registered yet.</td></tr>`;
    } else {
        table.innerHTML = vehicles.map(v => `
            <tr>
                <td>${escapeHTML(v.id)}</td>
                <td>${escapeHTML(v.model)}</td>
                <td>${escapeHTML(v.number)}</td>
                <td>${escapeHTML(v.category)}</td>
                <td>${money(v.rate)}</td>
                <td>
                    <button class="action-btn delete-btn"
                        data-delete-vehicle="${escapeHTML(v.id)}">Delete</button>
                </td>
            </tr>
        `).join("");
    }

    const select = document.getElementById("bookingVehicle");
    const selected = select.value;

    select.innerHTML = '<option value="">Select Vehicle</option>' +
        vehicles.map(v => `
            <option value="${escapeHTML(v.id)}"
                ${v.id === selected ? "selected" : ""}>
                ${escapeHTML(v.model)} - ${escapeHTML(v.category)}
                (${money(v.rate)}/KM)
            </option>
        `).join("");
}

// ============================================
// RENDER BOOKING HISTORY
// ============================================

function renderHistory() {
    const table = document.getElementById("historyTable");

    if (!bookings.length) {
        table.innerHTML =
            `<tr><td colspan="9" class="empty-message">No bookings available.</td></tr>`;
        return;
    }

    table.innerHTML = bookings.map(b => `
        <tr>
            <td>${escapeHTML(b.id)}</td>
            <td>${escapeHTML(b.customer)}</td>
            <td>${escapeHTML(b.pickup)} → ${escapeHTML(b.destination)}</td>
            <td>${Number(b.distance).toFixed(1)} KM</td>
            <td>${escapeHTML(b.driverName)}</td>
            <td>${escapeHTML(b.vehicleName)}</td>
            <td>${money(b.fare)}</td>
            <td><span class="status-badge">${escapeHTML(b.status)}</span></td>
            <td>
                ${b.status === "Booked" ? `
                    <button class="action-btn"
                        data-booking-action="complete"
                        data-id="${escapeHTML(b.id)}">Complete</button>
                    <button class="action-btn delete-btn"
                        data-booking-action="cancel"
                        data-id="${escapeHTML(b.id)}">Cancel</button>
                ` : "—"}
            </td>
        </tr>
    `).join("");
}

// ============================================
// DRIVER-WISE REPORTS
// ============================================

function renderReports() {
    const table = document.getElementById("reportTable");

    if (!drivers.length) {
        table.innerHTML =
            `<tr><td colspan="5" class="empty-message">No driver reports available.</td></tr>`;
        return;
    }

    table.innerHTML = drivers.map(driver => {
        const trips = bookings.filter(b => b.driverID === driver.id);

        const completed = trips.filter(b => b.status === "Completed");
        const cancelled = trips.filter(b => b.status === "Cancelled");

        const revenue = completed.reduce((sum, b) => sum + Number(b.fare), 0);

        return `
            <tr>
                <td>${escapeHTML(driver.name)}</td>
                <td>${trips.length}</td>
                <td>${completed.length}</td>
                <td>${cancelled.length}</td>
                <td>${money(revenue)}</td>
            </tr>
        `;
    }).join("");
}

// ============================================
// DASHBOARD
// ============================================

function renderDashboard() {
    document.getElementById("totalDrivers").textContent = drivers.length;
    document.getElementById("totalVehicles").textContent = vehicles.length;
    document.getElementById("totalBookings").textContent = bookings.length;

    const completed = bookings.filter(b => b.status === "Completed");

    document.getElementById("completedTrips").textContent = completed.length;

    const revenue = completed.reduce((sum, b) => sum + Number(b.fare), 0);

    document.getElementById("totalRevenue").textContent = money(revenue);
}

// =======