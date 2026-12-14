(() => {
  "use strict";

  const config = window.DYSTRYKT_SUPABASE_CONFIG || {};
  const connection = document.querySelector("#connection-status");
  const configAlert = document.querySelector("#config-alert");
  const loginView = document.querySelector("#login-view");
  const dashboard = document.querySelector("#dashboard-view");
  const loginForm = document.querySelector("#login-form");
  const loginMessage = document.querySelector("#login-message");

  function setConnection(state, label) {
    if (!connection) return;
    connection.dataset.state = state;
    connection.querySelector("strong").textContent = label;
  }

  function setMessage(target, message, kind = "") {
    if (!target) return;
    target.textContent = message;
    target.dataset.state = kind;
  }

  function toast(message, error = false) {
    const node = document.querySelector("#admin-toast");
    if (!node) return;
    node.textContent = message;
    node.dataset.state = error ? "error" : "success";
    node.classList.add("is-visible");
    window.clearTimeout(toast.timer);
    toast.timer = window.setTimeout(() => node.classList.remove("is-visible"), 3300);
  }

  function setBusy(form, busy, busyLabel) {
    const button = form?.querySelector('[type="submit"]');
    if (!button) return;
    if (busy) {
      button.dataset.originalHtml = button.innerHTML;
      button.disabled = true;
      button.textContent = busyLabel;
    } else {
      button.disabled = false;
      if (button.dataset.originalHtml) button.innerHTML = button.dataset.originalHtml;
      delete button.dataset.originalHtml;
      if (window.lucide?.createIcons) window.lucide.createIcons();
    }
  }

  if (!/^https:\/\//.test(config.url || "") || !config.anonKey || !window.supabase?.createClient) {
    setConnection("offline", "Baza nie jest podłączona");
    if (configAlert) configAlert.hidden = false;
    if (loginView) loginView.hidden = true;
    if (window.lucide?.createIcons) window.lucide.createIcons();
    return;
  }

  const client = window.supabase.createClient(config.url, config.anonKey, {
    auth: { autoRefreshToken: true, persistSession: true, detectSessionInUrl: false }
  });
  const adminUser = { id: null };
  const announcementsList = document.querySelector("#managed-announcements");
  const galleryList = document.querySelector("#managed-gallery");
  const announcementForm = document.querySelector("#announcement-form");
  const photoForm = document.querySelector("#photo-form");
  const cancelEditButton = document.querySelector("#cancel-edit-announcement");
  let editingAnnouncementId = null;

  async function checkAdmin(user) {
    if (!user?.id) return false;
    const { data, error } = await client.from("site_admins").select("user_id").eq("user_id", user.id).maybeSingle();
    if (error) throw error;
    return Boolean(data);
  }

  async function showSession(session) {
    if (!session?.user) {
      adminUser.id = null;
      loginView.hidden = false;
      dashboard.hidden = true;
      setConnection("online", "Połączono z bazą");
      return;
    }

    setConnection("loading", "Sprawdzam uprawnienia");
    try {
      const allowed = await checkAdmin(session.user);
      if (!allowed) {
        await client.auth.signOut();
        loginView.hidden = false;
        dashboard.hidden = true;
        setConnection("online", "Połączono z bazą");
        setMessage(loginMessage, "To konto nie ma uprawnień do panelu. Poproś właściciela o dodanie go do administracji.", "error");
        return;
      }
      adminUser.id = session.user.id;
      loginView.hidden = true;
      dashboard.hidden = false;
      setConnection("online", "Panel zabezpieczony");
      await refreshAll();
    } catch (error) {
      loginView.hidden = false;
      dashboard.hidden = true;
      setConnection("offline", "Nie można wczytać panelu");
      setMessage(loginMessage, error.message || "Nie udało się wczytać danych panelu.", "error");
    }
  }

  function dateLabel(value) {
    const parsed = new Date(value);
    return Number.isNaN(parsed.getTime()) ? "" : new Intl.DateTimeFormat("pl-PL", { day: "numeric", month: "short", year: "numeric" }).format(parsed);
  }

  function makeEmpty(text) {
    const empty = document.createElement("p");
    empty.className = "managed-empty";
    empty.textContent = text;
    return empty;
  }

  function actionButton(iconName, label, action) {
    const button = document.createElement("button");
    button.className = "icon-button list-action";
    button.type = "button";
    button.setAttribute("aria-label", label);
    button.title = label;
    const icon = document.createElement("i");
    icon.dataset.lucide = iconName;
    button.append(icon);
    button.addEventListener("click", action);
    return button;
  }

  async function deleteAnnouncement(item) {
    if (!window.confirm(`Usunąć ogłoszenie „${item.title}”?`)) return;
    const { error } = await client.from("announcements").delete().eq("id", item.id);
    if (error) return toast(error.message, true);
    toast("Ogłoszenie zostało usunięte.");
    await refreshAll();
  }

  function startAnnouncementEdit(item) {
    editingAnnouncementId = item.id;
    announcementForm.elements.title.value = item.title;
    announcementForm.elements.category.value = item.category;
    announcementForm.elements.body.value = item.body;
    announcementForm.elements.published.checked = item.published;
    document.querySelector("#announcement-submit").innerHTML = '<i data-lucide="save"></i> Zapisz zmiany';
    cancelEditButton.hidden = false;
    if (window.lucide?.createIcons) window.lucide.createIcons();
    announcementForm.scrollIntoView({ behavior: "smooth", block: "center" });
    announcementForm.elements.title.focus({ preventScroll: true });
  }

  function resetAnnouncementEdit() {
    editingAnnouncementId = null;
    announcementForm.reset();
    announcementForm.elements.published.checked = true;
    document.querySelector("#announcement-submit").innerHTML = '<i data-lucide="send"></i> Dodaj ogłoszenie';
    cancelEditButton.hidden = true;
    setMessage(document.querySelector("#announcement-message"), "");
    if (window.lucide?.createIcons) window.lucide.createIcons();
  }

  async function deletePhoto(item) {
    if (!window.confirm("Usunąć ten screen z galerii i pamięci zdjęć?")) return;
    const { error: rowError } = await client.from("gallery").delete().eq("id", item.id);
    if (rowError) return toast(rowError.message, true);
    const { error: storageError } = await client.storage.from("dystrykt-gallery").remove([item.image_path]);
    if (storageError) toast("Wpis usunięty, ale plik zdjęcia wymaga ręcznego sprzątnięcia: " + storageError.message, true);
    else toast("Screen został usunięty z galerii.");
    await refreshAll();
  }

  function announcementRow(item) {
    const row = document.createElement("article");
    row.className = "managed-row";
    const symbol = document.createElement("span");
    symbol.className = "managed-row-icon";
    const icon = document.createElement("i");
    icon.dataset.lucide = item.category === "Wydarzenie" ? "party-popper" : item.category === "Ważne" ? "circle-alert" : "sparkles";
    symbol.append(icon);
    const copy = document.createElement("div");
    copy.className = "managed-row-copy";
    const title = document.createElement("strong");
    title.textContent = item.title;
    const meta = document.createElement("span");
    meta.textContent = `${item.category} • ${dateLabel(item.created_at)} • ${item.published ? "Opublikowane" : "Szkic"}`;
    copy.append(title, meta);
    const actions = document.createElement("div");
    actions.className = "managed-actions";
    actions.append(actionButton("pencil", "Edytuj ogłoszenie", () => startAnnouncementEdit(item)), actionButton("trash-2", "Usuń ogłoszenie", () => deleteAnnouncement(item)));
    row.append(symbol, copy, actions);
    return row;
  }

  function galleryRow(item) {
    const row = document.createElement("article");
    row.className = "managed-photo-row";
    const url = client.storage.from("dystrykt-gallery").getPublicUrl(item.image_path).data.publicUrl;
    const image = document.createElement("img");
    image.src = url;
    image.alt = item.caption || "Zrzut ekranu z serwera";
    image.loading = "lazy";
    const copy = document.createElement("div");
    copy.className = "managed-row-copy";
    const title = document.createElement("strong");
    title.textContent = item.caption || "Screen z serwera";
    const meta = document.createElement("span");
    meta.textContent = dateLabel(item.created_at);
    copy.append(title, meta);
    row.append(image, copy, actionButton("trash-2", "Usuń screen", () => deletePhoto(item)));
    return row;
  }

  async function refreshAll() {
    if (!adminUser.id) return;
    announcementsList.replaceChildren(makeEmpty("Wczytuję ogłoszenia…"));
    galleryList.replaceChildren(makeEmpty("Wczytuję screeny…"));
    const [announcementResult, galleryResult] = await Promise.all([
      client.from("announcements").select("id,title,body,category,published,created_at").order("created_at", { ascending: false }).limit(50),
      client.from("gallery").select("id,image_path,caption,created_at").order("created_at", { ascending: false }).limit(50)
    ]);
    if (announcementResult.error) throw announcementResult.error;
    if (galleryResult.error) throw galleryResult.error;
    const announcements = announcementResult.data || [];
    const photos = galleryResult.data || [];
    document.querySelector("#stat-announcements").textContent = String(announcements.filter((item) => item.published).length);
    document.querySelector("#stat-photos").textContent = String(photos.length);
    document.querySelector("#admin-gallery-count").textContent = `${photos.length} ${photos.length === 1 ? "ZDJĘCIE" : "ZDJĘĆ"}`;
    announcementsList.replaceChildren(...(announcements.length ? announcements.map(announcementRow) : [makeEmpty("Nie ma jeszcze ogłoszeń. Dodaj pierwsze powyżej." )]));
    galleryList.replaceChildren(...(photos.length ? photos.map(galleryRow) : [makeEmpty("Galeria jest jeszcze pusta. Dodaj pierwszy screen powyżej.")]));
    if (window.lucide?.createIcons) window.lucide.createIcons();
  }

  loginForm.addEventListener("submit", async (event) => {
    event.preventDefault();
    setMessage(loginMessage, "");
    setBusy(loginForm, true, "Logowanie…");
    const values = new FormData(loginForm);
    const { data, error } = await client.auth.signInWithPassword({ email: values.get("email"), password: values.get("password") });
    setBusy(loginForm, false);
    if (error) return setMessage(loginMessage, "Logowanie nie powiodło się. Sprawdź dane i spróbuj ponownie.", "error");
    setMessage(loginMessage, "Zalogowano.", "success");
    await showSession(data.session);
  });

  announcementForm.addEventListener("submit", async (event) => {
    event.preventDefault();
    setMessage(document.querySelector("#announcement-message"), "");
    setBusy(announcementForm, true, "Publikuję…");
    const values = new FormData(announcementForm);
    const valuesToSave = {
      title: String(values.get("title")).trim(),
      body: String(values.get("body")).trim(),
      category: String(values.get("category")),
      published: values.get("published") === "on"
    };
    const result = editingAnnouncementId
      ? await client.from("announcements").update(valuesToSave).eq("id", editingAnnouncementId)
      : await client.from("announcements").insert(valuesToSave);
    setBusy(announcementForm, false);
    if (result.error) {
      setMessage(document.querySelector("#announcement-message"), result.error.message, "error");
      return;
    }
    const wasEditing = Boolean(editingAnnouncementId);
    resetAnnouncementEdit();
    toast(wasEditing ? "Ogłoszenie zostało zaktualizowane." : "Ogłoszenie dodane na tablicę DystryktMC.");
    await refreshAll();
  });

  const fileInput = document.querySelector("#photo-file");
  const dropzone = fileInput.closest(".upload-dropzone");
  dropzone.addEventListener("dragover", (event) => {
    event.preventDefault();
    dropzone.classList.add("is-dragging");
  });
  dropzone.addEventListener("dragleave", (event) => {
    if (!dropzone.contains(event.relatedTarget)) dropzone.classList.remove("is-dragging");
  });
  dropzone.addEventListener("drop", (event) => {
    event.preventDefault();
    dropzone.classList.remove("is-dragging");
    if (event.dataTransfer?.files?.length) {
      fileInput.files = event.dataTransfer.files;
      fileInput.dispatchEvent(new Event("change", { bubbles: true }));
    }
  });
  fileInput.addEventListener("change", () => {
    const file = fileInput.files?.[0];
    document.querySelector("#selected-file").textContent = file ? `${file.name} • ${(file.size / 1024 / 1024).toFixed(2)} MB` : "Nie wybrano pliku";
  });

  photoForm.addEventListener("submit", async (event) => {
    event.preventDefault();
    const message = document.querySelector("#photo-message");
    setMessage(message, "");
    const file = fileInput.files?.[0];
    const allowedTypes = ["image/jpeg", "image/png", "image/webp"];
    if (!file || !allowedTypes.includes(file.type) || file.size > 8 * 1024 * 1024) {
      setMessage(message, "Wybierz zdjęcie JPG, PNG lub WebP o rozmiarze do 8 MB.", "error");
      return;
    }
    setBusy(photoForm, true, "Wysyłam zdjęcie…");
    const extension = file.type === "image/png" ? "png" : file.type === "image/webp" ? "webp" : "jpg";
    const filePath = `${crypto.randomUUID()}.${extension}`;
    const uploadResult = await client.storage.from("dystrykt-gallery").upload(filePath, file, { contentType: file.type, cacheControl: "31536000", upsert: false });
    if (uploadResult.error) {
      setBusy(photoForm, false);
      setMessage(message, uploadResult.error.message, "error");
      return;
    }
    const caption = String(new FormData(photoForm).get("caption") || "").trim();
    const insertResult = await client.from("gallery").insert({ image_path: filePath, caption });
    if (insertResult.error) {
      await client.storage.from("dystrykt-gallery").remove([filePath]);
      setBusy(photoForm, false);
      setMessage(message, insertResult.error.message, "error");
      return;
    }
    setBusy(photoForm, false);
    photoForm.reset();
    document.querySelector("#selected-file").textContent = "Nie wybrano pliku";
    toast("Screen pojawił się w galerii na stronie.");
    await refreshAll();
  });

  document.querySelector("#logout-button").addEventListener("click", async () => {
    const { error } = await client.auth.signOut();
    if (error) toast(error.message, true);
    else toast("Wylogowano z panelu.");
    adminUser.id = null;
    dashboard.hidden = true;
    loginView.hidden = false;
  });
  cancelEditButton.addEventListener("click", resetAnnouncementEdit);
  document.querySelector("#refresh-content").addEventListener("click", () => refreshAll().catch((error) => toast(error.message, true)));

  client.auth.getSession().then(({ data, error }) => {
    if (error) {
      setConnection("offline", "Nie można połączyć z bazą");
      loginView.hidden = false;
      return;
    }
    return showSession(data.session);
  }).catch((error) => {
    setConnection("offline", "Błąd połączenia");
    loginView.hidden = false;
    setMessage(loginMessage, error.message || "Sprawdź połączenie z bazą.", "error");
  });

  if (window.lucide?.createIcons) window.lucide.createIcons();
})();
