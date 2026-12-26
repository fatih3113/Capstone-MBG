import { useEffect, useState } from 'react';

export interface RegionItem {
  id: string;
  name: string;
}

const BASE_URL = 'https://www.emsifa.com/api-wilayah-indonesia/api';

function toTitleCase(raw: string): string {
  return raw
    .toLowerCase()
    .split(/\s+/)
    .filter(Boolean)
    .map((w) => {
      if (w === 'dki' || w === 'di') return w.toUpperCase();
      return w.charAt(0).toUpperCase() + w.slice(1);
    })
    .join(' ');
}

function normalizeName(v: string): string {
  return v.trim().toLowerCase();
}

async function fetchRegionList(url: string): Promise<RegionItem[]> {
  const res = await fetch(url);
  if (!res.ok) throw new Error(`HTTP ${res.status}`);
  const data = (await res.json()) as Array<{ id: string; name: string }>;
  return data.map((item) => ({
    id: String(item.id),
    name: toTitleCase(item.name),
  }));
}

/**
 * Hook cascading dropdown wilayah Indonesia
 * (Provinsi -> Kabupaten/Kota -> Kecamatan -> Kelurahan/Desa).
 */
export function useIndonesiaRegions(
  selectedProvinsi: string,
  selectedKabupaten: string,
  selectedKecamatan = '',
) {
  const [provinces, setProvinces] = useState<RegionItem[]>([]);
  const [regencies, setRegencies] = useState<RegionItem[]>([]);
  const [districts, setDistricts] = useState<RegionItem[]>([]);
  const [villages, setVillages] = useState<RegionItem[]>([]);

  const [loadingProv, setLoadingProv] = useState(false);
  const [loadingKab, setLoadingKab] = useState(false);
  const [loadingKec, setLoadingKec] = useState(false);
  const [loadingKel, setLoadingKel] = useState(false);
  const [apiFailed, setApiFailed] = useState(false);

  useEffect(() => {
    let cancelled = false;
    setLoadingProv(true);
    fetchRegionList(`${BASE_URL}/provinces.json`)
      .then((list) => {
        if (!cancelled) {
          setProvinces(list);
          setApiFailed(false);
        }
      })
      .catch(() => {
        if (!cancelled) setApiFailed(true);
      })
      .finally(() => {
        if (!cancelled) setLoadingProv(false);
      });
    return () => {
      cancelled = true;
    };
  }, []);

  useEffect(() => {
    const prov = provinces.find(
      (p) => normalizeName(p.name) === normalizeName(selectedProvinsi),
    );
    if (!prov) {
      setRegencies([]);
      setDistricts([]);
      return;
    }

    let cancelled = false;
    setLoadingKab(true);
    fetchRegionList(`${BASE_URL}/regencies/${prov.id}.json`)
      .then((list) => {
        if (!cancelled) setRegencies(list);
      })
      .catch(() => {
        if (!cancelled) setRegencies([]);
      })
      .finally(() => {
        if (!cancelled) setLoadingKab(false);
      });

    return () => {
      cancelled = true;
    };
  }, [provinces, selectedProvinsi]);

  useEffect(() => {
    const kab = regencies.find(
      (k) => normalizeName(k.name) === normalizeName(selectedKabupaten),
    );
    if (!kab) {
      setDistricts([]);
      return;
    }

    let cancelled = false;
    setLoadingKec(true);
    fetchRegionList(`${BASE_URL}/districts/${kab.id}.json`)
      .then((list) => {
        if (!cancelled) setDistricts(list);
      })
      .catch(() => {
        if (!cancelled) setDistricts([]);
      })
      .finally(() => {
        if (!cancelled) setLoadingKec(false);
      });

    return () => {
      cancelled = true;
    };
  }, [regencies, selectedKabupaten]);

  useEffect(() => {
    const kec = districts.find(
      (d) => normalizeName(d.name) === normalizeName(selectedKecamatan),
    );
    if (!kec) {
      setVillages([]);
      return;
    }

    let cancelled = false;
    setLoadingKel(true);
    fetchRegionList(`${BASE_URL}/villages/${kec.id}.json`)
      .then((list) => {
        if (!cancelled) setVillages(list);
      })
      .catch(() => {
        if (!cancelled) setVillages([]);
      })
      .finally(() => {
        if (!cancelled) setLoadingKel(false);
      });

    return () => {
      cancelled = true;
    };
  }, [districts, selectedKecamatan]);

  return {
    provinces,
    regencies,
    districts,
    villages,
    loadingProv,
    loadingKab,
    loadingKec,
    loadingKel,
    apiFailed,
  };
}

let allKabupatenCache: string[] | null = null;

/**
 * Mengambil seluruh daftar Kabupaten/Kota se-Indonesia sekali (di-cache di memori)
 * untuk dropdown Kota/Kabupaten pada form Sekolah & Posyandu.
 */
export function useAllKabupaten() {
  const [kabupatenList, setKabupatenList] = useState<string[]>(allKabupatenCache ?? []);
  const [loading, setLoading] = useState(allKabupatenCache === null);
  const [apiFailed, setApiFailed] = useState(false);

  useEffect(() => {
    if (allKabupatenCache) return;
    let cancelled = false;
    setLoading(true);
    fetchRegionList(`${BASE_URL}/provinces.json`)
      .then((provs) =>
        Promise.all(
          provs.map((p) =>
            fetchRegionList(`${BASE_URL}/regencies/${p.id}.json`).catch(() => [] as RegionItem[]),
          ),
        ),
      )
      .then((groups) => {
        if (cancelled) return;
        const unique = Array.from(new Set(groups.flat().map((r) => r.name))).sort((a, b) =>
          a.localeCompare(b, 'id'),
        );
        allKabupatenCache = unique;
        setKabupatenList(unique);
        setApiFailed(unique.length === 0);
      })
      .catch(() => {
        if (!cancelled) setApiFailed(true);
      })
      .finally(() => {
        if (!cancelled) setLoading(false);
      });
    return () => {
      cancelled = true;
    };
  }, []);

  return { kabupatenList, loading, apiFailed };
}
