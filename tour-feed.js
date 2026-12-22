// Public Control Room feed. The archived JSON contains only previously public shows.
(() => {
  const endpoint = "https://smnvgrxoyqjdaeukvpwm.supabase.co/rest/v1/rpc/oathbound_tour_feed_v1";
  const apikey = "sb_publishable_24Vp3t42YMeyFW10hbqRAw_Zysxr42L";
  const slug = value => (value || "").toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "");
  const safeUrl = value => /^https?:\/\//i.test(value || "") ? value : "";
  function clock(value) {
    if (!value) return "";
    const [hours, minutes] = value.split(":");
    return `${Number(hours) % 12 || 12}:${minutes} ${Number(hours) >= 12 ? "PM" : "AM"}`;
  }

  function normalize(row, archive) {
    if (!row.event_id || !/^\d{4}-\d{2}-\d{2}$/.test(row.event_date)) throw Error("Invalid tour feed");
    const original = archive.find(s => row.event_slug === "oathbound-" + s.id || row.event_slug === s.id)
      || archive.find(s => s.date === row.event_date && slug(s.venue) === slug(row.venue_name)
        && slug(s.city) === slug(row.venue_city));
    const sameVenue = original && (slug(original.venue) === slug(row.venue_name)
      || (original.id === "2026-06-27-medford-or" && row.venue_name === "Rockafairy Hall"))
      && slug(original.city) === slug(row.venue_city);
    const areaOnly = ["area-only", "area_only"].includes(row.display_mode);
    const cancelled = row.status === "cancelled";
    const bands = (row.lineup || []).map(band => {
      const old = original?.featuredBands.find(b => b.bandName === band.bandName);
      const socials = { ...old?.socials, ...band.socials };
      for (const key of Object.keys(socials)) socials[key] = safeUrl(socials[key]);
      return { ...band, socials };
    });
    const lineupArtists = bands.map(b => b.bandName);
    const citySlug = slug(row.venue_city);
    const regionSlug = slug(row.venue_region);
    const key = sameVenue && original.assetsKey || [regionSlug, citySlug].filter(Boolean).join("/");
    const venue = areaOnly ? "" : row.venue_name || "";
    const address = areaOnly ? "" : row.address_line_1 || (sameVenue ? original.address : "");
    return {
      id: original?.id || row.event_slug || row.event_id, tourId: row.tour_slug || original?.tourId,
      date: row.event_date, showName: areaOnly ? row.venue_city : row.event_name,
      showTime: clock(row.show_time), doorsTime: clock(row.doors_time), timeZone: row.timezone,
      venue, address, city: row.venue_city || "", region: row.venue_region || "", country: row.venue_country || "",
      market: row.market || (sameVenue && original.market) || "",
      regionName: row.region_name || (sameVenue && original.regionName) || "",
      citySlug, regionSlug, assetsKey: key, assetsPath: key ? "/street-team/kits/" + key + "/" : "",
      lineup: lineupArtists.join("; "), lineupArtists, featuredBands: bands,
      supportedBand: bands.find(b => b.role === "headline"),
      supportingBands: bands.filter(b => b.role !== "headline"),
      ageRestriction: row.age_restriction || "", ticketStatus: row.ticket_status,
      ticketUrl: cancelled || areaOnly ? "" : safeUrl(row.ticket_url),
      ticketLabel: row.ticket_label || "Tickets", isFreeShow: row.admission_type === "free",
      doorSalesOnly: row.ticket_status === "door_only",
      notes: cancelled ? "Cancelled. " + (row.cancellation_message || "") :
        areaOnly ? "" : row.description || row.short_description || "",
      displayMode: areaOnly ? "area-only" : "full", status: row.status,
      public: true, streetTeam: !cancelled
    };
  }

  window.loadOathboundCampaign = async () => {
    const url = new URL("oathbound_campaign_v1", endpoint);
    const controller = new AbortController();
    const timeout = setTimeout(() => controller.abort(), 4000);
    try {
      const response = await fetch(url, { headers: { apikey }, signal: controller.signal, cache: "no-store" });
      return response.ok ? await response.json() : null;
    } finally {
      clearTimeout(timeout);
    }
  };

  async function read(url, headers = {}) {
    const controller = new AbortController();
    const timeout = setTimeout(() => controller.abort(), 6000);
    try {
      const response = await fetch(url, { headers, cache: "no-store", signal: controller.signal });
      if (!response.ok) throw Error("Tour feed HTTP " + response.status);
      const data = await response.json();
      if (!Array.isArray(data)) throw Error("Invalid tour feed response");
      return data;
    } finally {
      clearTimeout(timeout);
    }
  }

  window.loadOathboundShows = async root => {
    const [remote, local] = await Promise.allSettled([
      read(endpoint, { apikey }), read(root + "/data/shows.json")
    ]);
    try {
      if (remote.status === "rejected") throw remote.reason;
      // A successful empty feed means Control Room has no published dates.
      const shows = remote.value.map(row => normalize(row, local.value || []));
      document.documentElement.dataset.tourSource = "supabase";
      return shows;
    } catch (error) {
      if (local.status === "rejected") throw error;
      console.warn("Using the public Oathbound archive", error);
      document.documentElement.dataset.tourSource = "archive";
      return local.value.map(show => {
        if (show.id !== "2026-09-12-citrus-heights-ca") return show;
        const bands = show.featuredBands.filter(b => b.bandName === "Oathbound");
        return { ...show, lineup: "Oathbound", lineupArtists: ["Oathbound"],
          featuredBands: bands, supportedBand: bands[0], supportingBands: [] };
      });
    }
  };
})();
