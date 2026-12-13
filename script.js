(() => {
  "use strict";

  document.documentElement.classList.add("js");

  const entry = document.querySelector("#entry-screen");
  const siteShell = document.querySelector("#site-shell");
  const enterButton = document.querySelector("#enter-world");

  if (entry && siteShell && enterButton) {
    document.body.classList.add("intro-active");
    siteShell.setAttribute("aria-hidden", "true");
    enterButton.focus({ preventScroll: true });

    let hasEntered = false;
    const enterSite = () => {
      if (hasEntered) return;
      hasEntered = true;
      document.body.classList.remove("intro-active");
      document.body.classList.add("has-entered");
      entry.setAttribute("aria-hidden", "true");
      siteShell.setAttribute("aria-hidden", "false");
      window.setTimeout(() => {
        entry.remove();
        document.querySelector("#main")?.focus({ preventScroll: true });
      }, 760);
    };

    enterButton.addEventListener("click", enterSite);
    enterButton.addEventListener("keydown", (event) => {
      if (event.key === "Enter" || event.key === " ") {
        event.preventDefault();
        enterSite();
      }
    });
  }

  const menuButton = document.querySelector(".menu-toggle");
  const navigation = document.querySelector("#primary-nav");

  function closeMenu() {
    if (!menuButton || !navigation) return;
    menuButton.setAttribute("aria-expanded", "false");
    menuButton.setAttribute("aria-label", "Otwórz menu");
    navigation.classList.remove("is-open");
  }

  if (menuButton && navigation) {
    menuButton.addEventListener("click", () => {
      const isOpen = menuButton.getAttribute("aria-expanded") === "true";
      menuButton.setAttribute("aria-expanded", String(!isOpen));
      menuButton.setAttribute("aria-label", isOpen ? "Otwórz menu" : "Zamknij menu");
      navigation.classList.toggle("is-open", !isOpen);
    });

    navigation.querySelectorAll("a").forEach((link) => link.addEventListener("click", closeMenu));
    document.addEventListener("keydown", (event) => {
      if (event.key === "Escape") closeMenu();
    });
    document.addEventListener("click", (event) => {
      if (navigation.classList.contains("is-open") && !navigation.contains(event.target) && !menuButton.contains(event.target)) closeMenu();
    });
    window.addEventListener("resize", () => {
      if (window.innerWidth > 820) closeMenu();
    });
  }

  const toast = document.querySelector("#toast");
  const toastMessage = document.querySelector("#toast-message");
  let toastTimer;

  function showToast(message) {
    if (!toast || !toastMessage) return;
    toastMessage.textContent = message;
    toast.classList.add("is-visible");
    window.clearTimeout(toastTimer);
    toastTimer = window.setTimeout(() => toast.classList.remove("is-visible"), 2800);
  }

  async function copyText(value) {
    if (navigator.clipboard && window.isSecureContext) {
      await navigator.clipboard.writeText(value);
      return;
    }

    const temporaryInput = document.createElement("textarea");
    temporaryInput.value = value;
    temporaryInput.setAttribute("readonly", "");
    temporaryInput.style.position = "fixed";
    temporaryInput.style.opacity = "0";
    temporaryInput.style.pointerEvents = "none";
    document.body.appendChild(temporaryInput);
    temporaryInput.select();
    const copied = document.execCommand("copy");
    temporaryInput.remove();
    if (!copied) throw new Error("Schowek jest niedostępny");
  }

  document.querySelectorAll("[data-copy-ip]").forEach((button) => {
    button.addEventListener("click", async () => {
      const address = button.getAttribute("data-copy-ip") || "dystryktmc.pl";
      try {
        await copyText(address);
        showToast(`Skopiowano IP: ${address}`);
      } catch {
        showToast(`Adres serwera: ${address}`);
      }
    });
  });

  const status = document.querySelector("#server-status");
  const statusCopy = document.querySelector("#server-status-copy");

  async function updateServerStatus() {
    if (!status || !statusCopy) return;
    const controller = new AbortController();
    const timeout = window.setTimeout(() => controller.abort(), 6500);

    try {
      const response = await fetch("https://api.mcsrvstat.us/3/dystryktmc.pl", {
        signal: controller.signal,
        cache: "no-store"
      });
      if (!response.ok) throw new Error("Nie udało się odczytać statusu serwera");

      const server = await response.json();
      if (!server.online) {
        statusCopy.textContent = "Serwer jest teraz offline";
        status.dataset.state = "offline";
        return;
      }

      const players = Math.max(0, Number(server.players?.online) || 0);
      const noun = players === 1 ? "gracz" : "graczy";
      statusCopy.textContent = `Online • ${players} ${noun}`;
      status.dataset.state = "online";
    } catch {
      statusCopy.textContent = "Nie można sprawdzić statusu serwera";
      status.dataset.state = "fallback";
    } finally {
      window.clearTimeout(timeout);
    }
  }

  updateServerStatus();

  const revealItems = document.querySelectorAll(".reveal");
  if ("IntersectionObserver" in window) {
    const revealObserver = new IntersectionObserver((entries, observer) => {
      entries.forEach((entryItem) => {
        if (!entryItem.isIntersecting) return;
        entryItem.target.classList.add("is-visible");
        observer.unobserve(entryItem.target);
      });
    }, { threshold: 0.12, rootMargin: "0px 0px -24px 0px" });
    revealItems.forEach((item) => revealObserver.observe(item));
  } else {
    revealItems.forEach((item) => item.classList.add("is-visible"));
  }

  if (window.lucide?.createIcons) window.lucide.createIcons();
})();
