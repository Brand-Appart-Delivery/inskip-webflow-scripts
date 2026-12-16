// src/components/select.js — listes déroulantes des formulaires au rendu des filtres.
//
// Chaque <select> d'un formulaire (sauf multiple) garde son champ, mais la liste
// qui s'ouvre au clic n'est plus celle du navigateur : c'est un menu comme celui
// des filtres du blog (boîte blanche arrondie, ombre douce, options en cascade).
// Le <select> natif reste dans la page, masqué : c'est lui qui est envoyé avec
// le formulaire (Webflow, form-recap.js) et qui porte la validation.
//
// STRUCTURE (Webflow) : aucun attribut à poser.
//   .field-select-wrap > select (+ icône chevron) : le bouton prend les classes
//   du select, donc le même rendu ; l'option à valeur vide sert de texte d'aide.
// OPTIONS : data-select-native sur un <select> pour garder la liste du navigateur.
// ÉTAT : .is-select-open sur le conteneur ; aria-expanded sur le bouton ;
//   aria-selected sur l'option choisie, .is-active sur l'option survolée au clavier.
// Clavier : flèches, Début/Fin, Entrée/Espace, Échap, Tab, frappe d'une lettre.

let uid = 0;

function enhance(select) {
  const wrap = select.parentElement;
  const id = `sel-${++uid}`;
  const options = [...select.options].filter((o) => o.value !== "" && !o.disabled);
  const placeholder = [...select.options].find((o) => o.value === "");

  // Bouton : mêmes classes que le select pour garder le rendu du champ.
  const button = document.createElement("button");
  button.type = "button";
  button.className = `${select.className} select-button`;
  button.setAttribute("aria-haspopup", "listbox");
  button.setAttribute("aria-expanded", "false");
  button.setAttribute("aria-controls", `${id}-list`);
  button.id = `${id}-btn`;
  const text = document.createElement("span");
  text.className = "select-button-text";
  button.append(text);

  // Libellé du champ : <label for>, sinon le label du même bloc.
  const label =
    (select.id && document.querySelector(`label[for="${CSS.escape(select.id)}"]`)) ||
    wrap.parentElement?.querySelector("label");
  if (label) {
    if (!label.id) label.id = `${id}-label`;
    button.setAttribute("aria-labelledby", `${label.id} ${button.id}`);
    label.addEventListener("click", (e) => {
      e.preventDefault();
      button.focus();
    });
  } else if (select.getAttribute("aria-label")) {
    button.setAttribute("aria-label", select.getAttribute("aria-label"));
  }

  // Liste des options.
  const list = document.createElement("ul");
  list.id = `${id}-list`;
  list.className = "select-panel";
  list.setAttribute("role", "listbox");
  list.setAttribute("tabindex", "-1");
  list.setAttribute("data-lenis-prevent", "");
  if (label) list.setAttribute("aria-labelledby", label.id);
  const items = options.map((opt, i) => {
    const li = document.createElement("li");
    li.id = `${id}-opt-${i}`;
    li.className = "select-option";
    li.setAttribute("role", "option");
    li.textContent = opt.text;
    li.style.setProperty("--opt-i", Math.min(i, 8));
    list.append(li);
    return li;
  });

  // Le select natif reste dessous (validation, envoi) mais n'est plus atteignable.
  select.classList.add("select-native");
  select.tabIndex = -1;
  select.setAttribute("aria-hidden", "true");
  select.after(button, list);

  let active = -1;

  function render() {
    const current = options.indexOf(select.options[select.selectedIndex]);
    text.textContent = current >= 0 ? options[current].text : placeholder?.text || "";
    button.classList.toggle("is-placeholder", current < 0);
    items.forEach((li, i) => li.setAttribute("aria-selected", String(i === current)));
  }

  function setActive(i) {
    active = Math.max(0, Math.min(items.length - 1, i));
    items.forEach((li, n) => li.classList.toggle("is-active", n === active));
    list.setAttribute("aria-activedescendant", items[active].id);
    const li = items[active];
    if (li.offsetTop < list.scrollTop) list.scrollTop = li.offsetTop - 8;
    else if (li.offsetTop + li.offsetHeight > list.scrollTop + list.clientHeight)
      list.scrollTop = li.offsetTop + li.offsetHeight - list.clientHeight + 8;
  }

  const isOpen = () => wrap.classList.contains("is-select-open");

  function open() {
    if (isOpen()) return;
    document.dispatchEvent(new CustomEvent("inskip:select-open", { detail: wrap }));
    wrap.classList.add("is-select-open");
    button.setAttribute("aria-expanded", "true");
    // Pas la place en dessous : la liste s'ouvre au-dessus du champ.
    list.classList.remove("is-above");
    const r = list.getBoundingClientRect();
    if (r.bottom > window.innerHeight - 8 && button.getBoundingClientRect().top > r.height + 16) {
      list.classList.add("is-above");
    }
    const current = options.indexOf(select.options[select.selectedIndex]);
    setActive(current >= 0 ? current : 0);
    list.focus({ preventScroll: true });
  }

  function close(focusButton = true) {
    if (!isOpen()) return;
    wrap.classList.remove("is-select-open");
    button.setAttribute("aria-expanded", "false");
    list.removeAttribute("aria-activedescendant");
    if (focusButton) button.focus({ preventScroll: true });
  }

  function choose(i) {
    const opt = options[i];
    if (opt && select.value !== opt.value) {
      select.value = opt.value;
      select.dispatchEvent(new Event("input", { bubbles: true }));
      select.dispatchEvent(new Event("change", { bubbles: true }));
    }
    render();
    close();
  }

  button.addEventListener("click", () => (isOpen() ? close() : open()));
  button.addEventListener("keydown", (e) => {
    if (["ArrowDown", "ArrowUp", "Enter", " "].includes(e.key)) {
      e.preventDefault();
      open();
    }
  });

  items.forEach((li, i) => {
    li.addEventListener("click", () => choose(i));
    li.addEventListener("mousemove", () => active !== i && setActive(i));
  });

  // Frappe d'une lettre : option suivante qui commence par cette lettre.
  function typeahead(key) {
    const k = key.toLowerCase();
    const order = items.map((_, n) => (active + 1 + n) % items.length);
    const hit = order.find((n) => options[n].text.trim().toLowerCase().startsWith(k));
    if (hit !== undefined) setActive(hit);
  }

  list.addEventListener("keydown", (e) => {
    switch (e.key) {
      case "ArrowDown":
        e.preventDefault();
        setActive(active + 1);
        break;
      case "ArrowUp":
        e.preventDefault();
        setActive(active - 1);
        break;
      case "Home":
        e.preventDefault();
        setActive(0);
        break;
      case "End":
        e.preventDefault();
        setActive(items.length - 1);
        break;
      case "Enter":
      case " ":
        e.preventDefault();
        choose(active);
        break;
      case "Escape":
        e.preventDefault();
        close();
        break;
      case "Tab":
        close(false);
        break;
      default:
        if (e.key.length === 1 && !e.metaKey && !e.ctrlKey) typeahead(e.key);
    }
  });

  // Clic ailleurs, ou une autre liste qui s'ouvre : on ferme.
  document.addEventListener("click", (e) => {
    if (isOpen() && !wrap.contains(e.target)) close(false);
  });
  document.addEventListener("inskip:select-open", (e) => e.detail !== wrap && close(false));

  // Valeur changée par le code ou formulaire remis à zéro.
  select.addEventListener("change", render);
  select.form?.addEventListener("reset", () => setTimeout(render));

  render();
}

export function initSelects(root = document) {
  root
    .querySelectorAll("form select:not([multiple]):not([data-select-native])")
    .forEach((select) => {
      if (select.classList.contains("select-native")) return;
      // Le conteneur doit pouvoir accueillir la liste : on le crée au besoin.
      if (!select.parentElement.classList.contains("field-select-wrap")) {
        const wrap = document.createElement("div");
        wrap.className = "field-select-wrap";
        select.before(wrap);
        wrap.append(select);
      }
      enhance(select);
    });
}
