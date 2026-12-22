(() => {
  // Independent of the show feed. A missing migration or an expired campaign leaves the static page intact.
  window.oathboundActiveTourCampaign = null;
  window.oathboundTourCampaignReady = loadTourCampaign();

  async function loadTourCampaign() {
    try {
      const campaign = await window.loadOathboundCampaign?.();
      if (!campaign || typeof campaign.name !== "string" || !campaign.name.trim()) return null;
      applyCampaign(campaign);
      window.oathboundActiveTourCampaign = campaign;
      return campaign;
    } catch {
      return null;
    }
  }

  function color(value, fallback) {
    return /^#[a-f0-9]{6}$/i.test(value) ? value : fallback;
  }

  function mediaUrl(value) {
    try {
      const url = new URL(value);
      return url.protocol === "https:" && !url.username && !url.password ? url.href : "";
    } catch { return ""; }
  }

  function applyCampaign(campaign) {
    const root = document.documentElement;
    const theme = ["classic", "nocturne", "neon", "ember"].includes(campaign.theme) ? campaign.theme : "classic";
    root.dataset.tourTheme = theme;
    const accent = color(campaign.accent, "#ffffff");
    const secondary = color(campaign.accent2, "#ffffff");
    const button = color(campaign.button, accent);
    const vars = {
      "--accent": accent, "--tour-accent": accent, "--tour-accent-text": getReadableTextColor(accent),
      "--tour-accent-2": secondary, "--tour-kicker-color": secondary,
      "--tour-glow": color(campaign.glow, "#9098aa"),
      "--campaign-button": button, "--campaign-ink": getReadableTextColor(button)
    };
    for (const [key, value] of Object.entries(vars)) root.style.setProperty(key, value);
    if (document.body.dataset.widget) return;
    const logo = document.querySelector(".brand img");
    const logoUrl = mediaUrl(campaign.logoUrl);
    if (logo && logoUrl) {
      const probe = new Image();
      probe.onload = () => {
        logo.src = logoUrl;
        logo.alt = campaign.name;
        logo.closest(".brand")?.classList.add("brand--tour-logo");
      };
      probe.src = logoUrl;
    }
    applyBackdrop(campaign);
    if (document.body.dataset.page !== "upcoming") return;
    document.title = campaign.documentTitle || campaign.name + " | Oathbound";
    const description = document.querySelector('meta[name="description"]');
    if (campaign.seoDescription && description) description.content = campaign.seoDescription;
    setText(".eyebrow", campaign.eyebrow || campaign.name);
    setPageTitle(campaign.pageTitle || campaign.name, campaign.pageSubtitle);
    setText("#page-copy", campaign.pageCopy);
    setText("#shows-heading", campaign.showsHeading || "Tour dates");
  }

  function applyBackdrop(campaign) {
    const original = document.querySelector("video.background-video");
    const url = mediaUrl(campaign.backgroundUrl);
    if (!original || !url || !["image", "video"].includes(campaign.backgroundType)) return;
    const isVideo = campaign.backgroundType === "video";
    const media = document.createElement(isVideo ? "video" : "img");
    media.className = "campaign-backdrop";
    media.setAttribute("aria-hidden", "true");
    const restore = () => {
      media.remove();
      original.hidden = false;
      original.play().catch(() => {});
    };
    media.addEventListener("error", restore, {once:true});
    media.addEventListener(isVideo ? "loadeddata" : "load", () => {
      original.after(media);
      original.pause();
      original.hidden = true;
      if (isVideo && !matchMedia("(prefers-reduced-motion: reduce)").matches) media.play().catch(restore);
    }, {once:true});
    if (isVideo) {
      media.muted = true;
      media.loop = true;
      media.playsInline = true;
      media.preload = "auto";
    } else media.alt = "";
    media.src = url;
  }

  function setText(selector, value) {
    const element = document.querySelector(selector);
    const text = String(value || "").trim();

    if (element && text) {
      element.textContent = text;
    }
  }

  function setPageTitle(title, subtitle) {
    const element = document.querySelector("#page-title");
    const titleText = String(title || "").trim();

    if (!element || !titleText) {
      return;
    }

    element.textContent = titleText;

    const subtitleText = String(subtitle || "").trim();
    if (subtitleText) {
      const subtitleElement = document.createElement("span");
      subtitleElement.textContent = subtitleText;
      element.appendChild(document.createTextNode(" "));
      element.appendChild(subtitleElement);
    }
  }

  function getReadableTextColor(backgroundColor) {
    const rgb = parseColor(backgroundColor);

    if (!rgb) {
      return "";
    }

    const black = { color: "#050505", luminance: getRelativeLuminance([5, 5, 5]) };
    const white = { color: "#ffffff", luminance: 1 };
    const backgroundLuminance = getRelativeLuminance(rgb);
    const blackContrast = getContrastRatio(backgroundLuminance, black.luminance);
    const whiteContrast = getContrastRatio(backgroundLuminance, white.luminance);

    return blackContrast >= whiteContrast ? black.color : white.color;
  }

  function parseColor(value) {
    const text = String(value || "").trim();
    const hexMatch = text.match(/^#([0-9a-f]{3}|[0-9a-f]{6})$/i);

    if (hexMatch) {
      const hex = hexMatch[1].length === 3
        ? hexMatch[1].split("").map((char) => `${char}${char}`).join("")
        : hexMatch[1];

      return [
        parseInt(hex.slice(0, 2), 16),
        parseInt(hex.slice(2, 4), 16),
        parseInt(hex.slice(4, 6), 16),
      ];
    }

    const rgbMatch = text.match(/^rgba?\(\s*(\d{1,3})[\s,]+(\d{1,3})[\s,]+(\d{1,3})/i);

    if (!rgbMatch) {
      return null;
    }

    return rgbMatch.slice(1, 4).map((channel) => Math.max(0, Math.min(255, Number(channel))));
  }

  function getRelativeLuminance(rgb) {
    const [red, green, blue] = rgb.map((channel) => {
      const value = channel / 255;
      return value <= 0.03928
        ? value / 12.92
        : ((value + 0.055) / 1.055) ** 2.4;
    });

    return 0.2126 * red + 0.7152 * green + 0.0722 * blue;
  }

  function getContrastRatio(luminanceA, luminanceB) {
    const lighter = Math.max(luminanceA, luminanceB);
    const darker = Math.min(luminanceA, luminanceB);
    return (lighter + 0.05) / (darker + 0.05);
  }

})();
