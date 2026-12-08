// M.Craft Studio — Interactive Scripts

document.addEventListener("DOMContentLoaded", () => {
  // 1. Dynamic Year
  const yearEl = document.getElementById("year");
  if (yearEl) {
    yearEl.textContent = new Date().getFullYear();
  }

  // 2. Light / Dark Mode Toggle (persisted in localStorage)
  const root = document.documentElement;
  const themeToggle = document.getElementById("themeToggle");
  const savedTheme = localStorage.getItem("mcraft-theme");

  if (savedTheme === "dark") {
    root.classList.add("dark");
  }

  if (themeToggle) {
    themeToggle.addEventListener("click", () => {
      const isDark = root.classList.toggle("dark");
      localStorage.setItem("mcraft-theme", isDark ? "dark" : "light");
    });
  }

  // 3. Mobile Navigation Drawer
  const menuToggle = document.getElementById("menuToggle");
  const mobileDrawer = document.getElementById("mobileDrawer");

  if (menuToggle && mobileDrawer) {
    menuToggle.addEventListener("click", () => {
      const expanded = menuToggle.getAttribute("aria-expanded") === "true";
      menuToggle.setAttribute("aria-expanded", String(!expanded));
      mobileDrawer.hidden = expanded;
    });

    mobileDrawer.querySelectorAll(".mobile-link").forEach((link) => {
      link.addEventListener("click", () => {
        menuToggle.setAttribute("aria-expanded", "false");
        mobileDrawer.hidden = true;
      });
    });
  }

  // 4. FAQ Accordion
  const faqTriggers = document.querySelectorAll(".faq-trigger");
  faqTriggers.forEach((trigger) => {
    trigger.addEventListener("click", () => {
      const expanded = trigger.getAttribute("aria-expanded") === "true";
      const panel = trigger.nextElementSibling;
      trigger.setAttribute("aria-expanded", String(!expanded));
      if (panel) {
        panel.hidden = expanded;
      }
    });
  });

  // 5. Interactive Project Brief Builder
  const briefForm = document.getElementById("briefForm");
  const briefPreview = document.getElementById("briefPreview");
  const copyBriefBtn = document.getElementById("copyBriefBtn");
  const formFeedback = document.getElementById("formFeedback");
  const submitBriefBtn = document.getElementById("submitBriefBtn");
  const emailDraftLink = document.getElementById("emailDraftLink");

  const buildBriefText = () => {
    const name = document.getElementById("studentName").value.trim() || "[Your Name]";
    const email = document.getElementById("customerEmail").value.trim() || "[Your Email]";
    const mobile = document.getElementById("customerMobile").value.trim() || "[Your Mobile Number]";
    const title = document.getElementById("projectTitle").value.trim() || "[Your Capstone Title]";
    const deadline = document.getElementById("deadline").value;
    const notes = document.getElementById("notes").value.trim();

    const selectedServices = Array.from(
      document.querySelectorAll('input[name="service"]:checked')
    ).map((el) => el.value);

    const servicesText = selectedServices.length
      ? selectedServices.join(", ")
      : "Not selected yet";

    let message = `Hi Milan! I'd like a quote from M.Craft Studio.
`;
    message += `• Name: ${name}
`;
    message += `• Email: ${email}
`;
    message += `• Mobile: ${mobile}
`;
    message += `• Project Title: ${title}
`;
    message += `• Services Needed: ${servicesText}
`;
    message += `• Target Timeline: ${deadline}`;
    if (notes) {
      message += `
• Notes: ${notes}`;
    }
    return message;
  };

  const updatePreview = () => {
    const message = buildBriefText();
    if (briefPreview) {
      briefPreview.textContent = message;
    }
  };

  const copyMessage = async () => {
    const text = buildBriefText();
    try {
      await navigator.clipboard.writeText(text);
      if (formFeedback) {
        formFeedback.textContent = "Brief copied to your clipboard.";
      }
    } catch {
      if (formFeedback) {
        formFeedback.textContent = "Select and copy the brief from the preview above.";
      }
    }
  };

  const buildEmailDraftUrl = (inquiry) => {
    const emailUrl = new URL("mailto:milanmsd30@gmail.com");
    emailUrl.searchParams.set("subject", `New M.Craft Studio inquiry from ${inquiry.name}`);
    emailUrl.searchParams.set("body", [
      "New project inquiry for M.Craft Studio",
      "",
      `Name: ${inquiry.name}`,
      `Email: ${inquiry.email}`,
      `Mobile: ${inquiry.mobile}`,
      `Project title: ${inquiry.projectTitle}`,
      `Services needed: ${inquiry.services.length ? inquiry.services.join(", ") : "Not selected yet"}`,
      `Target timeline: ${inquiry.deadline}`,
      `Notes: ${inquiry.notes || "None"}`
    ].join("\n"));
    return emailUrl.toString();
  };

  const submitInquiry = async () => {
    if (!briefForm || !submitBriefBtn) return;

    const originalButtonText = submitBriefBtn.textContent;
    submitBriefBtn.disabled = true;
    submitBriefBtn.textContent = "Submitting...";
    if (formFeedback) formFeedback.textContent = "";

    const payload = {
      name: document.getElementById("studentName").value.trim(),
      email: document.getElementById("customerEmail").value.trim(),
      mobile: document.getElementById("customerMobile").value.trim(),
      projectTitle: document.getElementById("projectTitle").value.trim(),
      services: Array.from(
        document.querySelectorAll('input[name="service"]:checked')
      ).map((input) => input.value),
      deadline: document.getElementById("deadline").value,
      notes: document.getElementById("notes").value.trim(),
      website: document.getElementById("website").value.trim()
    };
    const emailDraftUrl = buildEmailDraftUrl(payload);

    try {
      const response = await fetch("/api/inquiries", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload)
      });
      const result = await response.json();
      if (!response.ok) {
        throw new Error(result.error || `Request failed (${response.status}).`);
      }

      emailDraftLink.href = emailDraftUrl;
      emailDraftLink.hidden = false;
      if (formFeedback) {
        formFeedback.textContent = "Your brief was saved. Your email app should open; review the draft and tap Send.";
      }
      window.location.assign(emailDraftUrl);
    } catch (error) {
      console.error("Could not save the project inquiry:", error);
      emailDraftLink.href = emailDraftUrl;
      emailDraftLink.hidden = false;
      if (formFeedback) {
        formFeedback.textContent = "Online saving failed. Your email draft is ready—review it and tap Send so your request reaches us.";
      }
      window.location.assign(emailDraftUrl);
    } finally {
      submitBriefBtn.disabled = false;
      submitBriefBtn.textContent = originalButtonText;
    }
  };

  if (briefForm) {
    briefForm.addEventListener("input", () => {
      updatePreview();
      if (formFeedback) formFeedback.textContent = "";
    });
    briefForm.addEventListener("change", updatePreview);
    briefForm.addEventListener("submit", (e) => {
      e.preventDefault();
      submitInquiry();
    });
    updatePreview();
  }

  if (copyBriefBtn) {
    copyBriefBtn.addEventListener("click", copyMessage);
  }
});
