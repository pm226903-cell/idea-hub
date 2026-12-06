const titleInput = document.getElementById("ideaTitle");
const descriptionInput = document.getElementById("ideaDescription");
const ideaList = document.getElementById("ideaList");
const searchInput = document.getElementById("searchInput");
const ideaForm = document.getElementById("ideaForm");
const formError = document.getElementById("formError");
const characterCount = document.getElementById("characterCount");
const ideaCount = document.getElementById("ideaCount");
const sortIdeas = document.getElementById("sortIdeas");
const authDialog = document.getElementById("authDialog");
const authForm = document.getElementById("authForm");
const authName = document.getElementById("authName");
const authPassword = document.getElementById("authPassword");
const authError = document.getElementById("authError");
const authTitle = document.getElementById("authTitle");
const authSubmit = document.getElementById("authSubmit");
const toggleAuth = document.getElementById("toggleAuth");
const authButton = document.getElementById("authButton");
const welcomeUser = document.getElementById("welcomeUser");
const installButton = document.getElementById("installButton");
const installDialog = document.getElementById("installDialog");
let installPrompt = null;

let ideas = [];
let users = [];
let currentUser = null;

try {
  ideas = JSON.parse(localStorage.getItem("ideasHubIdeas") || "[]");
  if (!Array.isArray(ideas) || !ideas.length) {
    const previousIdeas = JSON.parse(localStorage.getItem("ideasHub") || "[]");
    if (Array.isArray(previousIdeas)) ideas = previousIdeas;
  }
} catch {
  ideas = [];
}

try {
  users = JSON.parse(localStorage.getItem("ideasHubUsers") || "[]");
  if (!Array.isArray(users)) users = [];
} catch {
  users = [];
}

try {
  currentUser = JSON.parse(sessionStorage.getItem("ideasHubUser") || "null");
} catch {
  currentUser = null;
}
let isSignup = false;

function saveIdeas() {
  localStorage.setItem("ideasHubIdeas", JSON.stringify(ideas));
}

function createElement(tag, className, text) {
  const element = document.createElement(tag);
  if (className) element.className = className;
  if (text !== undefined) element.textContent = text;
  return element;
}

function updateAccountUI() {
  if (currentUser) {
    welcomeUser.textContent = "Hi, " + currentUser.name;
    authButton.textContent = "Log out";
  } else {
    welcomeUser.textContent = "";
    authButton.textContent = "Log in";
  }
}

function openAuth() {
  authError.textContent = "";
  authName.value = "";
  authPassword.value = "";
  authDialog.showModal();
  authName.focus();
}

function displayIdeas() {
  ideaList.replaceChildren();
  const search = searchInput.value.toLowerCase().trim();
  const filtered = ideas.filter(idea =>
    idea.title.toLowerCase().includes(search) ||
    idea.description.toLowerCase().includes(search) ||
    idea.name.toLowerCase().includes(search)
  );

  if (sortIdeas.value === "popular") {
    filtered.sort((a, b) => b.likes - a.likes);
  } else {
    filtered.sort((a, b) => b.createdAt - a.createdAt);
  }

  ideaCount.textContent = ideas.length + (ideas.length === 1 ? " idea" : " ideas");
  if (!filtered.length) {
    ideaList.append(createElement("p", "empty-state",
      ideas.length ? "No ideas match your search." : "No ideas yet. Be the first to share one!"));
    return;
  }

  filtered.forEach(idea => {
    const card = createElement("article", "idea-card");
    const top = createElement("div", "card-top");
    const avatar = createElement("div", "avatar", idea.name.charAt(0).toUpperCase());
    const meta = createElement("div", "card-meta");
    meta.append(createElement("strong", "", idea.name), createElement("span", "", "Community member"));
    top.append(avatar, meta);
    card.append(
      top,
      createElement("h3", "", idea.title),
      createElement("p", "idea-description", idea.description)
    );

    const actions = createElement("div", "card-actions");
    const likeButton = createElement("button", "like-button", "♡ " + idea.likes);
    likeButton.type = "button";
    likeButton.addEventListener("click", () => {
      if (!currentUser) {
        openAuth();
        return;
      }
      idea.likes++;
      saveIdeas();
      displayIdeas();
    });
    actions.append(likeButton);

    if (currentUser && currentUser.name === idea.name) {
      const deleteButton = createElement("button", "delete-button", "Delete");
      deleteButton.type = "button";
      deleteButton.addEventListener("click", () => {
        ideas = ideas.filter(item => item.id !== idea.id);
        saveIdeas();
        displayIdeas();
      });
      actions.append(deleteButton);
    }

    card.append(actions);
    ideaList.append(card);
  });
}

ideaForm.addEventListener("submit", event => {
  event.preventDefault();
  if (!currentUser) {
    openAuth();
    return;
  }

  const title = titleInput.value.trim();
  const description = descriptionInput.value.trim();
  if (!title || !description) {
    formError.textContent = "Please add both a title and a description.";
    return;
  }

  ideas.unshift({
    id: Date.now(),
    name: currentUser.name,
    title,
    description,
    likes: 0,
    createdAt: Date.now()
  });
  saveIdeas();
  titleInput.value = "";
  descriptionInput.value = "";
  characterCount.textContent = "0 / 500";
  formError.textContent = "";
  displayIdeas();
});

descriptionInput.addEventListener("input", () => {
  characterCount.textContent = descriptionInput.value.length + " / 500";
});

authButton.addEventListener("click", () => {
  if (currentUser) {
    currentUser = null;
    sessionStorage.removeItem("ideasHubUser");
    updateAccountUI();
  } else {
    openAuth();
  }
});

toggleAuth.addEventListener("click", () => {
  isSignup = !isSignup;
  authTitle.textContent = isSignup ? "Create account" : "Log in";
  authSubmit.textContent = isSignup ? "Create account" : "Log in";
  toggleAuth.textContent = isSignup ? "Already have an account? Log in" : "New here? Create an account";
  authError.textContent = "";
});

authForm.addEventListener("submit", event => {
  event.preventDefault();
  const name = authName.value.trim();
  const password = authPassword.value;
  if (!name || password.length < 4) {
    authError.textContent = "Enter your name and a password with at least 4 characters.";
    return;
  }

  if (isSignup) {
    if (users.some(user => user.name.toLowerCase() === name.toLowerCase())) {
      authError.textContent = "That name is already registered.";
      return;
    }
    users.push({ name, password });
  } else {
    const user = users.find(item =>
      item.name.toLowerCase() === name.toLowerCase() && item.password === password
    );
    if (!user) {
      authError.textContent = "Name or password is incorrect.";
      return;
    }
  }

  localStorage.setItem("ideasHubUsers", JSON.stringify(users));
  currentUser = { name };
  sessionStorage.setItem("ideasHubUser", JSON.stringify(currentUser));
  authDialog.close();
  updateAccountUI();
  displayIdeas();
  installButton.hidden = false;

  window.addEventListener("beforeinstallprompt", event => {
    event.preventDefault();
    installPrompt = event;
    installButton.hidden = false;
  });

  installButton.addEventListener("click", async () => {
    if (!installPrompt) {
      installDialog.showModal();
      return;
    }
    installPrompt.prompt();
    await installPrompt.userChoice;
    installPrompt = null;
    installButton.hidden = true;
  });

  window.addEventListener("appinstalled", () => {
    installPrompt = null;
    installButton.hidden = true;
  });

  if ("serviceWorker" in navigator) {
    window.addEventListener("load", () => {
      navigator.serviceWorker.register("./service-worker.js").catch(() => {});
    });
  }
});

document.getElementById("closeAuth").addEventListener("click", () => authDialog.close());
document.getElementById("heroButton").addEventListener("click", () => {
  if (!currentUser) openAuth();
  else titleInput.focus();
});
searchInput.addEventListener("input", displayIdeas);
sortIdeas.addEventListener("change", displayIdeas);

updateAccountUI();
displayIdeas();
