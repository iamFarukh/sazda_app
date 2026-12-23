type NominatimAddress = {
  city?: string;
  town?: string;
  village?: string;
  municipality?: string;
  county?: string;
  state?: string;
  country?: string;
  country_code?: string;
};

type NominatimReverse = {
  display_name?: string;
  address?: NominatimAddress;
};

const UA = 'Sazda/1.0 (prayer times; contact: app@sazda.local)';

/**
 * Reverse geocode coordinates to a short city label (e.g. "London, UK").
 * Uses OpenStreetMap Nominatim; respect their usage policy for production volume.
 */
export async function reverseGeocodeCity(
  latitude: number,
  longitude: number,
): Promise<{ city: string; countryCode?: string }> {
  const url = `https://nominatim.openstreetmap.org/reverse?format=jsonv2&lat=${encodeURIComponent(
    String(latitude),
  )}&lon=${encodeURIComponent(String(longitude))}`;

  const res = await fetch(url, {
    headers: {
      'User-Agent': UA,
      Accept: 'application/json',
    },
  });

  if (!res.ok) {
    throw new Error(`Geocode HTTP ${res.status}`);
  }

  const data = (await res.json()) as NominatimReverse;
  const a = data.address;
  const place =
    a?.city ??
    a?.town ??
    a?.village ??
    a?.municipality ??
    a?.county ??
    a?.state;
  const countryCode = a?.country_code?.toUpperCase();
  const country = a?.country ?? countryCode;
  const city =
    [place, country].filter(Boolean).join(', ') ||
    data.display_name?.split(',').slice(0, 2).join(',').trim();
  if (!city) throw new Error('Location name unavailable');
  return { city, countryCode };
}
