// Page logic: beach list, conditions, live session reports, and the admin panel.
// auth.js tells us who is logged in through the 'skimline:auth' event.

// ---------------- //
// PAGE STATE       //
// ---------------- //

let me = null;              // The logged-in MongoDB user, or null if signed out
let beaches = [];           // All beaches from GET /api/beaches
let reports = [];           // Reports for the selected beach, newest first
let selectedBeachId = null; // The beach currently being viewed
let editingBeachId = null;  // Admin: the beach being edited, or null when adding a new one

// ---------------- //
// HELPERS          //
// ---------------- //

// Shortcut for document.getElementById
const $ = (id) => document.getElementById(id);

// Make an element with optional text and click handler.
// Text is always set with textContent, so user-written text can't inject HTML.
const el = (tag, text, onClick) => {
    const element = document.createElement(tag);
    if (text !== undefined) element.textContent = text;
    if (onClick) element.addEventListener('click', onClick);
    return element;
};

// Call our API. Adds the Clerk login token when the user is signed in.
// Throws an Error with the server's message if the request fails.
const api = async (path, method = 'GET', body) => {
    const headers = {};
    const token = await window.getAuthToken();

    if (token) headers['Authorization'] = `Bearer ${token}`;
    if (body) headers['Content-Type'] = 'application/json';

    const response = await fetch(path, {
        method,
        headers,
        body: body ? JSON.stringify(body) : undefined
    });

    const data = await response.json();

    if (!response.ok) {
        throw new Error(data.error || `Request failed (${response.status})`);
    }

    return data;
};

// Turn an API time into a short hour: '2026-12-12 13:00' -> '1pm'
const formatHour = (time) => {
    const hour = Number(time.slice(11, 13));
    const suffix = hour < 12 ? 'am' : 'pm';
    return `${hour % 12 || 12}${suffix}`;
};

// Turn a tide level (0 = today's low, 1 = today's high) into a word
const tideWord = (level) => level < 1 / 3 ? 'low' : level < 2 / 3 ? 'mid' : 'high';

// ---------------- //
// BEACHES          //
// ---------------- //

// Fetch all beaches and redraw both beach lists
const loadBeaches = async () => {
    beaches = await api('/api/beaches');
    renderBeachList();
    renderAdminBeachList();
};

// Draw one button per beach; the selected one is bold
const renderBeachList = () => {
    const list = $('beach-list');
    list.replaceChildren();

    for (const beach of beaches) {
        const button = el('button', `${beach.name} (${beach.city})`, () => selectBeach(beach._id));
        if (beach._id === selectedBeachId) button.className = 'selected';

        const item = el('li');
        item.append(button);
        list.append(item);
    }
};

// Show a beach: its conditions and its reports
const selectBeach = async (beachId) => {
    selectedBeachId = beachId;
    renderBeachList();

    // Only get live report updates for the beach being viewed
    socket.emit('watchBeach', beachId);

    const beach = beaches.find(b => b._id === beachId);
    $('beach-name').textContent = `${beach.name}, ${beach.city}`;
    $('conditions').hidden = false;
    $('reports').hidden = false;

    loadConditions(beachId);
    loadReports(beachId);
};

// ---------------- //
// CONDITIONS       //
// ---------------- //

// Fetch today's skim score for a beach (GET /api/beaches/:id/conditions)
const loadConditions = async (beachId) => {
    const body = $('conditions-body');
    body.replaceChildren(el('p', 'Loading conditions...'));

    try {
        const data = await api(`/api/beaches/${beachId}/conditions`);

        // The user may have clicked another beach while this was loading
        if (beachId !== selectedBeachId) return;

        renderConditions(data);

    } catch (error) {
        // e.g. "Beach is missing idealTide..."
        body.replaceChildren(el('p', error.message));
    }
};

// Draw the best window and a table with one row per daylight hour
const renderConditions = (data) => {
    const body = $('conditions-body');
    body.replaceChildren();

    // Best time to go today
    const best = data.bestWindow;
    body.append(el('p', best
        ? `Best time today: ${formatHour(best.start)} to ${formatHour(best.end)} (average score ${best.averageScore}/10)`
        : 'No good window today.'));

    body.append(el('p', `Ideal tide here: ${data.beach.idealTide}`));

    // Table header
    const table = el('table');
    const header = el('tr');
    for (const title of ['Time', 'Score', 'Tide', 'Waves', 'Wind', 'Weather']) {
        header.append(el('th', title));
    }
    table.append(header);

    // One row per daylight hour (night hours are skipped)
    for (const hour of data.hours.filter(h => h.isDaylight)) {
        const row = el('tr');
        row.append(
            el('td', formatHour(hour.time)),
            el('td', `${hour.score}/10`),
            el('td', `${tideWord(hour.tideLevel)} (${hour.tideM} m)`),
            el('td', `${hour.waveHeightFt} ft @ ${hour.wavePeriodS} s`),
            el('td', `${hour.windMph} mph`),
            el('td', hour.condition)
        );
        table.append(row);
    }

    body.append(table);
};

// ---------------- //
// REPORTS          //
// ---------------- //

// Fetch the beach's newest reports (GET /api/beaches/:id/reports)
const loadReports = async (beachId) => {
    try {
        const data = await api(`/api/beaches/${beachId}/reports`);

        // The user may have clicked another beach while this was loading
        if (beachId !== selectedBeachId) return;

        reports = data;
        renderReports();

    } catch (error) {
        $('report-list').replaceChildren(el('li', error.message));
    }
};

// Draw the report list, with Edit/Delete buttons where the user is allowed to use them
const renderReports = () => {
    const list = $('report-list');
    list.replaceChildren();

    if (reports.length === 0) {
        list.append(el('li', 'No reports yet.'));
        return;
    }

    for (const report of reports) {
        const author = report.user ? report.user.displayName : 'Deleted user';
        const date = new Date(report.createdAt).toLocaleString();
        const comment = report.comment ? ` - ${report.comment}` : '';

        const item = el('li', `${report.rating}/10 by ${author} (${date})${comment} `);

        // These only decide which buttons to show; the server checks permissions again
        const isMine = me && report.user && report.user._id === me._id;
        const isAdmin = me && me.role === 'admin';

        // Users can edit their own reports
        if (isMine) {
            item.append(el('button', 'Edit', () => editReport(report)));
        }

        // Users can delete their own reports, admins can delete any
        if (isMine || isAdmin) {
            item.append(el('button', 'Delete', () => deleteReport(report)));
        }

        list.append(item);
    }
};

// Post a new report (POST /api/beaches/:id/reports)
$('report-form').addEventListener('submit', async (event) => {
    event.preventDefault(); // Stop the browser from reloading the page

    try {
        await api(`/api/beaches/${selectedBeachId}/reports`, 'POST', {
            rating: Number($('report-rating').value),
            comment: $('report-comment').value
        });

        // No need to redraw here: the new report arrives through the live socket update
        $('report-form').reset();

    } catch (error) {
        alert(error.message);
    }
});

// Edit your own report with two simple prompts (PUT /api/reports/:id)
const editReport = async (report) => {
    const rating = prompt('New rating (1-10):', report.rating);
    if (rating === null) return; // Cancelled

    const comment = prompt('New comment:', report.comment);
    if (comment === null) return; // Cancelled

    try {
        await api(`/api/reports/${report._id}`, 'PUT', { rating: Number(rating), comment });
    } catch (error) {
        alert(error.message);
    }
};

// Delete a report (DELETE /api/reports/:id)
const deleteReport = async (report) => {
    if (!confirm('Delete this report?')) return;

    try {
        await api(`/api/reports/${report._id}`, 'DELETE');
    } catch (error) {
        alert(error.message);
    }
};

// ---------------- //
// LIVE UPDATES     //
// ---------------- //

// Connect to the server's Socket.IO (see config/socket.js)
const socket = io();

// Re-join the beach's room if the connection drops and comes back
socket.on('connect', () => {
    if (selectedBeachId) socket.emit('watchBeach', selectedBeachId);
});

// Someone posted a report for this beach: add it to the top
socket.on('report:created', (report) => {
    reports.unshift(report);
    renderReports();
});

// Someone edited a report: swap in the new version
socket.on('report:updated', (report) => {
    reports = reports.map(r => r._id === report._id ? report : r);
    renderReports();
});

// Someone deleted a report: remove it
socket.on('report:deleted', ({ id }) => {
    reports = reports.filter(r => r._id !== id);
    renderReports();
});

// ---------------- //
// ADMIN            //
// ---------------- //

const beachForm = $('beach-form');

// Draw the admin's beach list with Edit/Delete buttons (admins only)
const renderAdminBeachList = () => {
    if (!me || me.role !== 'admin') return;

    const list = $('admin-beach-list');
    list.replaceChildren();

    for (const beach of beaches) {
        const item = el('li', `${beach.name} (tide: ${beach.idealTide || 'not set'}) `);
        item.append(
            el('button', 'Edit', () => startEditingBeach(beach)),
            el('button', 'Delete', () => deleteBeach(beach))
        );
        list.append(item);
    }
};

// Fill the form with a beach's values so the admin can change them
const startEditingBeach = (beach) => {
    editingBeachId = beach._id;

    for (const field of ['name', 'city', 'lat', 'lon', 'noaaStation', 'idealTide']) {
        beachForm.elements[field].value = beach[field] ?? '';
    }

    $('beach-submit').textContent = 'Save changes';
    $('beach-cancel').hidden = false;
};

// Clear the form and go back to "add a new beach" mode
const stopEditingBeach = () => {
    editingBeachId = null;
    beachForm.reset();
    $('beach-submit').textContent = 'Add beach';
    $('beach-cancel').hidden = true;
};

$('beach-cancel').addEventListener('click', stopEditingBeach);

// Save the form: update the beach being edited (PUT), or add a new one (POST)
beachForm.addEventListener('submit', async (event) => {
    event.preventDefault(); // Stop the browser from reloading the page

    const form = beachForm.elements;
    const beach = {
        name: form.name.value,
        city: form.city.value,
        lat: Number(form.lat.value),
        lon: Number(form.lon.value),
        noaaStation: form.noaaStation.value || null, // Empty box -> no station
        idealTide: form.idealTide.value
    };

    try {
        if (editingBeachId) {
            await api(`/api/beaches/${editingBeachId}`, 'PUT', beach);
        } else {
            await api('/api/beaches', 'POST', beach);
        }

        stopEditingBeach();
        await loadBeaches();

    } catch (error) {
        alert(error.message);
    }
});

// Delete a beach and its reports (DELETE /api/beaches/:id)
const deleteBeach = async (beach) => {
    if (!confirm(`Delete ${beach.name} and all its reports?`)) return;

    try {
        await api(`/api/beaches/${beach._id}`, 'DELETE');

        // If the deleted beach was open, close it
        if (selectedBeachId === beach._id) {
            selectedBeachId = null;
            $('conditions').hidden = true;
            $('reports').hidden = true;
        }

        await loadBeaches();

    } catch (error) {
        alert(error.message);
    }
};

// ---------------- //
// START            //
// ---------------- //

// Runs once auth.js knows whether the user is signed in
window.addEventListener('skimline:auth', (event) => {
    me = event.detail.user;

    // Signed-in users can post reports, admins also get the admin panel
    $('report-form').hidden = !me;
    $('report-sign-in').hidden = Boolean(me);
    $('admin').hidden = !me || me.role !== 'admin';

    loadBeaches().catch(error => {
        $('beach-list').replaceChildren(el('li', `Could not load beaches: ${error.message}`));
    });
});
