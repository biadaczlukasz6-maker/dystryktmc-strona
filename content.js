(() => {
  "use strict";

  const config = window.DYSTRYKT_SUPABASE_CONFIG || {};
  const announcementsRoot = document.querySelector("#public-announcements");
  const galleryRoot = document.querySelector("#public-gallery");
  const galleryCount = document.querySelector("#gallery-count");
  if (!announcementsRoot && !galleryRoot) return;

  const configured = /^https:\/\//.test(config.url || "") && Boolean(config.anonKey);
  if (!configured || !window.supabase?.createClient) {
    showEmptyStates();
    return;
  }

  const client = window.supabase.createClient(config.url, config.anonKey);
  const categoryIcons = { Wydarzenie: "party-popper", Aktualizacja: "sparkles", Ważne: "circle-alert", Nowość: "badge-plus" };
  const categoryClasses = { Wydarzenie: "wydarzenie", Aktualizacja: "aktualizacja", Ważne: "wazne", Nowość: "nowosc" };

  function showEmptyStates() {
    if (announcementsRoot) announcementsRoot.replaceChildren(emptyCard("megaphone", "Jeszcze cisza nad wyspą", "Nowe ogłoszenia DystryktMC pojawią się właśnie tutaj."));
    if (galleryRoot) galleryRoot.replaceChildren(emptyCard("camera", "Pokaż swoją wyspę", "Screeny z serwera dodane przez administrację pojawią się tutaj."));
    if (galleryCount) galleryCount.textContent = "0 ZDJĘĆ";
    if (window.lucide?.createIcons) window.lucide.createIcons();
  }

  function emptyCard(icon, title, copy) {
    const card = document.createElement("div");
    card.className = "community-empty";
    const symbol = document.createElement("span");
    symbol.className = "empty-icon";
    const iconNode = document.createElement("i");
    iconNode.dataset.lucide = icon;
    symbol.append(iconNode);
    const heading = document.createElement("strong");
    heading.textContent = title;
    const text = document.createElement("p");
    text.textContent = copy;
    card.append(symbol, heading, text);
    return card;
  }

  function formatDate(value) {
    const date = new Date(value);
    if (Number.isNaN(date.getTime())) return "DystryktMC";
    return new Intl.DateTimeFormat("pl-PL", { day: "numeric", month: "long", year: "numeric" }).format(date);
  }

  function announcementCard(item) {
    const card = document.createElement("article");
    card.className = "announcement-card";
    const top = document.createElement("div");
    top.className = "announcement-meta";
    const badge = document.createElement("span");
    badge.className = `announcement-category category-${categoryClasses[item.category] || "nowosc"}`;
    const icon = document.createElement("i");
    icon.dataset.lucide = categoryIcons[item.category] || "sparkles";
    badge.append(icon, document.createTextNode(item.category || "Nowość"));
    const date = document.createElement("time");
    date.dateTime = item.created_at;
    date.textContent = formatDate(item.created_at);
    top.append(badge, date);
    const title = document.createElement("h4");
    title.textContent = item.title;
    const body = document.createElement("p");
    body.textContent = item.body;
    card.append(top, title, body);
    return card;
  }

  function galleryCard(item) {
    const card = document.createElement("a");
    const imageUrl = client.storage.from("dystrykt-gallery").getPublicUrl(item.image_path).data.publicUrl;
    card.className = "gallery-shot";
    card.href = imageUrl;
    card.target = "_blank";
    card.rel = "noopener noreferrer";
    card.setAttribute("aria-label", item.caption || "Zrzut ekranu z serwera DystryktMC");
    const image = document.createElement("img");
    image.src = imageUrl;
    image.alt = item.caption || "Zrzut ekranu ze SkyBlocka DystryktMC";
    image.loading = "lazy";
    const caption = document.createElement("span");
    caption.textContent = item.caption || "DystryktMC SkyBlock";
    const zoom = document.createElement("i");
    zoom.dataset.lucide = "expand";
    card.append(image, caption, zoom);
    return card;
  }

  async function loadContent() {
    try {
      const [announcementResult, galleryResult] = await Promise.all([
        client.from("announcements").select("id,title,body,category,created_at").eq("published", true).order("created_at", { ascending: false }).limit(5),
        client.from("gallery").select("id,image_path,caption,created_at").order("created_at", { ascending: false }).limit(6)
      ]);
      if (announcementResult.error) throw announcementResult.error;
      if (galleryResult.error) throw galleryResult.error;

      const announcements = announcementResult.data || [];
      const photos = galleryResult.data || [];
      if (announcementsRoot) announcementsRoot.replaceChildren(...(announcements.length ? announcements.map(announcementCard) : [emptyCard("megaphone", "Jeszcze cisza nad wyspą", "Nowe ogłoszenia DystryktMC pojawią się właśnie tutaj.")]));
      if (galleryRoot) galleryRoot.replaceChildren(...(photos.length ? photos.map(galleryCard) : [emptyCard("camera", "Pokaż swoją wyspę", "Screeny z serwera dodane przez administrację pojawią się tutaj.")]));
      if (galleryCount) galleryCount.textContent = `${photos.length} ${photos.length === 1 ? "ZDJĘCIE" : "ZDJĘĆ"}`;
      if (window.lucide?.createIcons) window.lucide.createIcons();
    } catch (error) {
      console.warn("Nie udało się pobrać treści DystryktMC:", error.message || error);
      showEmptyStates();
    }
  }

  loadContent();
})();
