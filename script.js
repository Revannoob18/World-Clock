// Basic, curated timezone list (IANA names)
const TIMEZONES = [
	"Local",
	"UTC",
	"Europe/London",
	"Europe/Paris",
	"Europe/Berlin",
	"Europe/Moscow",
	"Asia/Jakarta",
	"Asia/Bangkok",
	"Asia/Singapore",
	"Asia/Kuala_Lumpur",
	"Asia/Hong_Kong",
	"Asia/Shanghai",
	"Asia/Tokyo",
	"Asia/Seoul",
	"Asia/Dubai",
	"Asia/Kolkata",
	"Australia/Sydney",
	"Pacific/Auckland",
	"America/New_York",
	"America/Chicago",
	"America/Denver",
	"America/Los_Angeles",
	"America/Sao_Paulo",
];

const STORAGE_KEY = "world-clock-cities-v1";
const THEME_KEY = "world-clock-theme";

const timezoneSelect = document.getElementById("timezoneSelect");
const cityLabelInput = document.getElementById("cityLabel");
const addCityForm = document.getElementById("addCityForm");
const resetClocksBtn = document.getElementById("resetClocks");
const clocksGrid = document.getElementById("clocksGrid");
const localTimeEl = document.getElementById("localTime");
const clocksMetaEl = document.getElementById("clocksMeta");
const emptyStateEl = document.getElementById("emptyState");
const themeToggleBtn = document.getElementById("themeToggle");
const themeIcon = document.getElementById("themeIcon");
const clockCardTemplate = document.getElementById("clockCardTemplate");

let cities = [];
let timerId = null;

function init() {
	initTheme();
	populateTimezoneSelect();
	loadFromStorage();
	renderAll();
	setupEvents();
	startTicker();
}

function initTheme() {
	const saved = localStorage.getItem(THEME_KEY);
	const prefersDark = window.matchMedia &&
		window.matchMedia("(prefers-color-scheme: dark)").matches;
	const theme = saved || (prefersDark ? "dark" : "light");
	setTheme(theme);
}

function setTheme(theme) {
	document.body.dataset.theme = theme;
	localStorage.setItem(THEME_KEY, theme);
}

themeToggleBtn.addEventListener("click", () => {
	const next = document.body.dataset.theme === "dark" ? "light" : "dark";
	setTheme(next);
});

function populateTimezoneSelect() {
	timezoneSelect.innerHTML = "";
	TIMEZONES.forEach((tz) => {
		const option = document.createElement("option");
		option.value = tz;
		option.textContent = tz === "Local" ? "Local time (device)" : tz;
		timezoneSelect.appendChild(option);
	});
}

function loadFromStorage() {
	try {
		const raw = localStorage.getItem(STORAGE_KEY);
		if (!raw) {
			// default: few useful cities
			cities = [
				{ id: crypto.randomUUID(), tz: "Local", label: "Waktu Anda" },
				{ id: crypto.randomUUID(), tz: "Asia/Jakarta", label: "Jakarta" },
				{ id: crypto.randomUUID(), tz: "Europe/London", label: "London" },
				{ id: crypto.randomUUID(), tz: "America/New_York", label: "New York" },
			];
			saveToStorage();
			return;
		}
		const parsed = JSON.parse(raw);
		if (Array.isArray(parsed)) {
			cities = parsed;
		}
	} catch (e) {
		console.error("Failed to load cities", e);
	}
}

function saveToStorage() {
	try {
		localStorage.setItem(STORAGE_KEY, JSON.stringify(cities));
	} catch (e) {
		console.error("Failed to save cities", e);
	}
}

function setupEvents() {
	addCityForm.addEventListener("submit", (e) => {
		e.preventDefault();
		const tz = timezoneSelect.value;
		const label = cityLabelInput.value.trim();
		if (!tz) return;

		const newCity = {
			id: crypto.randomUUID(),
			tz,
			label: label || (tz === "Local" ? "Waktu Anda" : tz.split("/").pop().replace(/_/g, " ")),
		};

		cities.push(newCity);
		cityLabelInput.value = "";
		saveToStorage();
		renderAll();
	});

	resetClocksBtn.addEventListener("click", () => {
		if (!confirm("Reset semua kota ke daftar awal?")) return;
		localStorage.removeItem(STORAGE_KEY);
		loadFromStorage();
		renderAll();
	});
}

function startTicker() {
	if (timerId) clearInterval(timerId);
	updateTimes();
	timerId = setInterval(updateTimes, 1000);
}

function formatWithTimezone(date, tz) {
	const options = {
		hour: "2-digit",
		minute: "2-digit",
		second: "2-digit",
		hour12: true,
		timeZone: tz === "Local" ? undefined : tz,
	};
	const formatter = new Intl.DateTimeFormat(undefined, options);
	return formatter.formatToParts(date).reduce(
		(acc, part) => {
			if (part.type === "dayPeriod") acc.ampm = part.value;
			else if (part.type === "hour" || part.type === "minute" || part.type === "second") {
				acc.time += (acc.time ? ":" : "") + part.value;
			}
			return acc;
		},
		{ time: "", ampm: "" }
	);
}

function getDateString(date, tz) {
	return new Intl.DateTimeFormat(undefined, {
		weekday: "short",
		month: "short",
		day: "2-digit",
		timeZone: tz === "Local" ? undefined : tz,
	}).format(date);
}

function getOffsetString(date, tz) {
	const localOffset = date.getTimezoneOffset();
	const locale = undefined;
	const target = tz === "Local" ? date : new Date(
		new Intl.DateTimeFormat(locale, {
			timeZone: tz,
			year: "numeric",
			month: "2-digit",
			day: "2-digit",
			hour: "2-digit",
			minute: "2-digit",
			second: "2-digit",
			hour12: false,
		})
			.format(date)
			.replace(
				/(?<y>\d{4})\D(?<m>\d{2})\D(?<d>\d{2}).(?<h>\d{2}).(?<min>\d{2}).(?<s>\d{2})/,
				"$1-$2-$3T$4:$5:$6"
			)
	);

	const diffMinutes = (target.getTime() - date.getTime()) / 60000 + localOffset;
	const sign = diffMinutes >= 0 ? "+" : "-";
	const abs = Math.abs(diffMinutes);
	const h = String(Math.floor(abs / 60)).padStart(2, "0");
	const m = String(Math.floor(abs % 60)).padStart(2, "0");
	return `UTC${sign}${h}:${m}`;
}

function renderAll() {
	clocksGrid.innerHTML = "";
	if (!cities.length) {
		emptyStateEl.style.display = "block";
		clocksMetaEl.textContent = "Tidak ada kota";
		return;
	}

	emptyStateEl.style.display = "none";
	clocksMetaEl.textContent = `${cities.length} kota ditampilkan`;

	cities.forEach((city) => {
		const node = clockCardTemplate.content.firstElementChild.cloneNode(true);
		node.dataset.id = city.id;

		const cityEl = node.querySelector('[data-role="city"]');
		const tzEl = node.querySelector('[data-role="timezone"]');
		const timeEl = node.querySelector('[data-role="time"]');
		const ampmEl = node.querySelector('[data-role="ampm"]');
		const dateEl = node.querySelector('[data-role="date"]');
		const offsetEl = node.querySelector('[data-role="offset"]');
		const removeBtn = node.querySelector('[data-role="remove"]');

		cityEl.textContent = city.label || city.tz;
		tzEl.textContent = city.tz === "Local" ? "Local (device)" : city.tz;

		node.addEventListener("click", (e) => {
			if (e.target.closest("button")) return;
			node.classList.toggle("highlight");
		});

		removeBtn.addEventListener("click", (e) => {
			e.stopPropagation();
			removeCity(city.id);
		});

		attachDragHandlers(node);

		node._refs = { timeEl, ampmEl, dateEl, offsetEl };

		clocksGrid.appendChild(node);
	});

	updateTimes();
}

function removeCity(id) {
	cities = cities.filter((c) => c.id !== id);
	saveToStorage();
	renderAll();
}

function updateTimes() {
	const now = new Date();

	if (localTimeEl) {
		const { time, ampm } = formatWithTimezone(now, "Local");
		localTimeEl.textContent = `Local: ${time} ${ampm}`;
	}

	clocksGrid.querySelectorAll(".clock-card").forEach((card) => {
		const id = card.dataset.id;
		const city = cities.find((c) => c.id === id);
		if (!city) return;

		const { time, ampm } = formatWithTimezone(now, city.tz);
		card._refs.timeEl.textContent = time;
		card._refs.ampmEl.textContent = ampm.toUpperCase();
		card._refs.dateEl.textContent = getDateString(now, city.tz);
		card._refs.offsetEl.textContent = getOffsetString(now, city.tz);
	});
}

let dragSrcEl = null;

function attachDragHandlers(card) {
	card.addEventListener("dragstart", (e) => {
		dragSrcEl = card;
		card.classList.add("dragging");
		e.dataTransfer.effectAllowed = "move";
	});

	card.addEventListener("dragend", () => {
		card.classList.remove("dragging");
		dragSrcEl = null;
	});
}

clocksGrid.addEventListener("dragover", (e) => {
	e.preventDefault();
	const afterElement = getDragAfterElement(clocksGrid, e.clientY);
	const dragging = document.querySelector(".clock-card.dragging");
	if (!dragging) return;
	if (afterElement == null) {
		clocksGrid.appendChild(dragging);
	} else {
		clocksGrid.insertBefore(dragging, afterElement);
	}
});

clocksGrid.addEventListener("drop", () => {
	const orderedIds = Array.from(clocksGrid.querySelectorAll(".clock-card")).map(
		(card) => card.dataset.id
	);
	cities.sort((a, b) => orderedIds.indexOf(a.id) - orderedIds.indexOf(b.id));
	saveToStorage();
});

function getDragAfterElement(container, y) {
	const cards = [...container.querySelectorAll(".clock-card:not(.dragging)")];
	return cards.reduce(
		(closest, child) => {
			const box = child.getBoundingClientRect();
			const offset = y - box.top - box.height / 2;
			if (offset < 0 && offset > closest.offset) {
				return { offset, element: child };
			}
			return closest;
		},
		{ offset: Number.NEGATIVE_INFINITY, element: null }
	).element;
}

document.addEventListener("DOMContentLoaded", init);

