// Maps a country (name or ISO-2 code) to a representative IANA time zone.
// Used to compute the recipient's local time so the bot can start sending
// when it is 9:00 PM in the recipient's own time zone.

const COUNTRY_TZ = {
  "United States": "America/New_York",
  US: "America/New_York",
  USA: "America/New_York",
  Canada: "America/Toronto",
  CA: "America/Toronto",
  "United Kingdom": "Europe/London",
  UK: "Europe/London",
  GB: "Europe/London",
  Ireland: "Europe/Dublin",
  France: "Europe/Paris",
  FR: "Europe/Paris",
  Germany: "Europe/Berlin",
  DE: "Europe/Berlin",
  Spain: "Europe/Madrid",
  ES: "Europe/Madrid",
  Italy: "Europe/Rome",
  IT: "Europe/Rome",
  Netherlands: "Europe/Amsterdam",
  NL: "Europe/Amsterdam",
  Switzerland: "Europe/Zurich",
  Sweden: "Europe/Stockholm",
  Norway: "Europe/Oslo",
  Poland: "Europe/Warsaw",
  Portugal: "Europe/Lisbon",
  Turkey: "Europe/Istanbul",
  Russia: "Europe/Moscow",
  RU: "Europe/Moscow",
  "United Arab Emirates": "Asia/Dubai",
  UAE: "Asia/Dubai",
  India: "Asia/Kolkata",
  IN: "Asia/Kolkata",
  Pakistan: "Asia/Karachi",
  China: "Asia/Shanghai",
  CN: "Asia/Shanghai",
  "Hong Kong": "Asia/Hong_Kong",
  Singapore: "Asia/Singapore",
  SG: "Asia/Singapore",
  Japan: "Asia/Tokyo",
  JP: "Asia/Tokyo",
  "South Korea": "Asia/Seoul",
  KR: "Asia/Seoul",
  Korea: "Asia/Seoul",
  Indonesia: "Asia/Jakarta",
  Thailand: "Asia/Bangkok",
  Vietnam: "Asia/Ho_Chi_Minh",
  Philippines: "Asia/Manila",
  Malaysia: "Asia/Kuala_Lumpur",
  Australia: "Australia/Sydney",
  AU: "Australia/Sydney",
  "New Zealand": "Pacific/Auckland",
  NZ: "Pacific/Auckland",
  Brazil: "America/Sao_Paulo",
  BR: "America/Sao_Paulo",
  Argentina: "America/Argentina/Buenos_Aires",
  Mexico: "America/Mexico_City",
  MX: "America/Mexico_City",
  Chile: "America/Santiago",
  Colombia: "America/Bogota",
  "South Africa": "Africa/Johannesburg",
  ZA: "Africa/Johannesburg",
  Egypt: "Africa/Cairo",
  Nigeria: "Africa/Lagos",
  Kenya: "Africa/Nairobi",
  "Saudi Arabia": "Asia/Riyadh",
  Israel: "Asia/Jerusalem",
};

const DEFAULT_TZ = "UTC";

function timezoneForCountry(country) {
  if (!country) return DEFAULT_TZ;
  const key = String(country).trim();
  if (COUNTRY_TZ[key]) return COUNTRY_TZ[key];
  // Case-insensitive fallback
  const lower = key.toLowerCase();
  for (const k of Object.keys(COUNTRY_TZ)) {
    if (k.toLowerCase() === lower) return COUNTRY_TZ[k];
  }
  return DEFAULT_TZ;
}

// Returns { hour, minute, iso, offsetLabel } for `now` expressed in the given time zone.
function localTimeInZone(tz, now = new Date()) {
  const zone = tz || DEFAULT_TZ;
  const fmt = new Intl.DateTimeFormat("en-US", {
    timeZone: zone,
    hour12: false,
    hour: "2-digit",
    minute: "2-digit",
    second: "2-digit",
    weekday: "short",
    month: "short",
    day: "2-digit",
  });
  const parts = fmt.formatToParts(now).reduce((acc, p) => {
    acc[p.type] = p.value;
    return acc;
  }, {});
  let hour = parseInt(parts.hour, 10);
  if (hour === 24) hour = 0; // some engines emit 24 for midnight
  return {
    hour,
    minute: parseInt(parts.minute, 10),
    label: `${parts.weekday} ${parts.month} ${parts.day} ${parts.hour}:${parts.minute}`,
    zone,
  };
}

module.exports = { timezoneForCountry, localTimeInZone, COUNTRY_TZ, DEFAULT_TZ };
