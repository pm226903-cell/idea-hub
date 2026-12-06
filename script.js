const titleInput = document.getElementById("ideaTitle");
const descriptionInput = document.getElementById("ideaDescription");
const categoryInput = document.getElementById("ideaCategory");
const tagsInput = document.getElementById("ideaTags");
const ideaList = document.getElementById("ideaList");
const searchInput = document.getElementById("searchInput");
const categoryFilter = document.getElementById("categoryFilter");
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
const profileButton = document.getElementById("profileButton");
const profileDialog = document.getElementById("profileDialog");
const profileForm = document.getElementById("profileForm");
const profileName = document.getElementById("profileName");
const profileBio = document.getElementById("profileBio");
const profileError = document.getElementById("profileError");
const notificationsButton = document.getElementById("notificationsButton");
const notificationCount = document.getElementById("notificationCount");
const notificationsDialog = document.getElementById("notificationsDialog");
const notificationList = document.getElementById("notificationList");
let installPrompt = null;
let editingIdeaId = null;

function readStorage(key, fallback) {
  try {
    const value = JSON.parse(localStorage.getItem(key));
    return value === null ? fallback : value;
  } catch {
    return fallback;
  }
}

let ideas = readStorage("ideasHubIdeas", []);
let users = readStorage("ideasHubUsers", []);
let notifications = readStorage("ideasHubNotifications", []);
let currentUser = readStorageSession("ideasHubUser");
let isSignup = false;

function readStorageSession(key) {
  try {
    return JSON.parse(sessionStorage.getItem(key) || "null");
  } catch {
    return null;
  }
}

if (!Array.isArray(ideas) || !ideas.length) {
  const legacyIdeas = readStorage("ideasHub", []);
  if (Array.isArray(legacyIdeas)) ideas = legacyIdeas;
}
if (!Array.isArray(ideas)) ideas = [];
ideas = ideas.filter(idea =>
  idea && typeof idea.title === "string" &&
  typeof idea.description === "string" && typeof idea.name === "string"
).map(idea => ({
  ...idea,
  id: idea.id || Date.now() + Math.random(),
  likes: Number.isFinite(idea.likes) ? idea.likes : 0,
  createdAt: Number.isFinite(idea.createdAt) ? idea.createdAt : Date.now(),
  category: idea.category || "Community",
  tags: Array.isArray(idea.tags) ? idea.tags : [],
  likedBy: Array.isArray(idea.likedBy)
    ? [...new Set(idea.likedBy.filter(userId => typeof userId === "string"))]
    : [],
  comments: Array.isArray(idea.comments) ? idea.comments : []
}));
if (!Array.isArray(users)) users = [];
if (!Array.isArray(notifications)) notifications = [];
users = users.filter(user => user && typeof user.name === "string").map(user => ({
  ...user,
  id: user.id || "user-" + Math.random().toString(36).slice(2),
  bio: user.bio || ""
}));
if (currentUser && !currentUser.id) {
  const matchingUser = users.find(user => user.name.toLowerCase() === String(currentUser.name).toLowerCase());
  if (matchingUser) currentUser = { id: matchingUser.id, name: matchingUser.name };
}

function saveIdeas() {
  localStorage.setItem("ideasHubIdeas", JSON.stringify(ideas));
}

function saveUsers() {
  localStorage.setItem("ideasHubUsers", JSON.stringify(users));
}

function saveNotifications() {
  localStorage.setItem("ideasHubNotifications", JSON.stringify(notifications));
}

function createElement(tag, className, text) {
  const element = document.createElement(tag);
  if (className) element.className = className;
  if (text !== undefined) element.textContent = text;
  return element;
}

function isIdeaOwner(idea) {
  return Boolean(currentUser && (
    (idea.ownerId && idea.ownerId === currentUser.id) ||
    idea.name.toLowerCase() === currentUser.name.toLowerCase()
  ));
}

function updateAccountUI() {
  welcomeUser.textContent = currentUser ? "Hi, " + currentUser.name : "";
  authButton.textContent = currentUser ? "Log out" : "Log in";
  profileButton.hidden = !currentUser;
  notificationsButton.hidden = !currentUser;
  updateNotificationBadge();
}

function updateNotificationBadge() {
  const unread = currentUser ? notifications.filter(item =>
    (item.recipientId === currentUser.id || item.recipientName === currentUser.name) && !item.read
  ).length : 0;
  notificationCount.textContent = String(unread);
  notificationCount.hidden = unread === 0;
  notificationsButton.setAttribute("aria-label", unread ? "Notifications, " + unread + " unread" : "Notifications");
}

function openAuth() {
  isSignup = false;
  authTitle.textContent = "Log in";
  authSubmit.textContent = "Log in";
  toggleAuth.textContent = "New here? Create an account";
  authError.textContent = "";
  authName.value = "";
  authPassword.value = "";
  authDialog.showModal();
  authName.focus();
}

function resetIdeaForm() {
  editingIdeaId = null;
  ideaForm.reset();
  formError.textContent = "";
  characterCount.textContent = "0 / 500";
  document.getElementById("postButton").textContent = "Publish idea";
  document.getElementById("share-heading").textContent = "Share your spark";
  document.getElementById("cancelEdit").hidden = true;
}

function startEditing(idea) {
  editingIdeaId = idea.id;
  titleInput.value = idea.title;
  descriptionInput.value = idea.description;
  categoryInput.value = idea.category;
  tagsInput.value = idea.tags.join(", ");
  characterCount.textContent = descriptionInput.value.length + " / 500";
  formError.textContent = "";
  document.getElementById("postButton").textContent = "Save changes";
  document.getElementById("share-heading").textContent = "Edit your idea";
  document.getElementById("cancelEdit").hidden = false;
  ideaForm.scrollIntoView({ behavior: "smooth", block: "center" });
  titleInput.focus();
}

function formatDate(timestamp) {
  return new Date(timestamp).toLocaleDateString(undefined, { month: "short", day: "numeric" });
}

function displayIdeas() {
  ideaList.replaceChildren();
  const search = searchInput.value.toLowerCase().trim();
  const category = categoryFilter.value;
  const filtered = ideas.filter(idea => {
    const searchableText = [
      idea.title, idea.description, idea.name, idea.category, ...idea.tags
    ].join(" ").toLowerCase();
    return searchableText.includes(search) && (!category || idea.category === category);
  });

  if (sortIdeas.value === "popular") {
    filtered.sort((a, b) => b.likes - a.likes);
  } else {
    filtered.sort((a, b) => b.createdAt - a.createdAt);
  }

  ideaCount.textContent = filtered.length + (filtered.length === 1 ? " idea" : " ideas");
  if (!filtered.length) {
    ideaList.append(createElement("p", "empty-state",
      ideas.length ? "No ideas match those filters." : "No ideas yet. Be the first to share one!"));
    return;
  }

  filtered.forEach(idea => {
    const card = createElement("article", "idea-card");
    card.id = "idea-" + idea.id;
    const top = createElement("div", "card-top");
    const avatar = createElement("div", "avatar", idea.name.charAt(0).toUpperCase());
    const meta = createElement("div", "card-meta");
    const author = createElement("strong", "", idea.name);
    const authorUser = users.find(user =>
      user.id === idea.ownerId || user.name.toLowerCase() === idea.name.toLowerCase()
    );
    meta.append(author, createElement("span", "", authorUser && authorUser.bio || "Community member"));
    top.append(avatar, meta);

    const categoryTag = createElement("span", "category-chip", idea.category);
    const details = createElement("div", "idea-details");
    details.append(categoryTag, createElement("time", "idea-date", formatDate(idea.createdAt)));
    const tags = createElement("div", "tag-list");
    idea.tags.forEach(tag => tags.append(createElement("span", "tag-chip", "#" + tag)));
    card.append(
      top,
      details,
      createElement("h3", "", idea.title),
      createElement("p", "idea-description", idea.description),
      tags
    );

    const actions = createElement("div", "card-actions");
    const hasLiked = Boolean(currentUser && idea.likedBy.includes(currentUser.id));
    const likeButton = createElement("button", "like-button",
      (hasLiked ? "Unlike" : "Like") + " (" + idea.likes + ")");
    likeButton.type = "button";
    likeButton.setAttribute("aria-label", (hasLiked ? "Unlike " : "Like ") + idea.title);
    likeButton.setAttribute("aria-pressed", String(hasLiked));
    likeButton.addEventListener("click", () => {
      if (!currentUser) {
        openAuth();
        return;
      }
      const userIndex = idea.likedBy.indexOf(currentUser.id);
      if (userIndex === -1) {
        idea.likedBy.push(currentUser.id);
        idea.likes++;
      } else {
        idea.likedBy.splice(userIndex, 1);
        idea.likes = Math.max(0, idea.likes - 1);
      }
      saveIdeas();
      displayIdeas();
    });
    actions.append(likeButton);

    if (isIdeaOwner(idea)) {
      const editButton = createElement("button", "secondary-button", "Edit");
      editButton.type = "button";
      editButton.addEventListener("click", () => startEditing(idea));
      const deleteButton = createElement("button", "delete-button", "Delete");
      deleteButton.type = "button";
      deleteButton.addEventListener("click", () => {
        ideas = ideas.filter(item => item.id !== idea.id);
        notifications = notifications.filter(item => item.ideaId !== idea.id);
        saveIdeas();
        saveNotifications();
        displayIdeas();
        updateNotificationBadge();
      });
      actions.append(editButton, deleteButton);
    }
    card.append(actions);

    const commentsSection = createElement("section", "comments-section");
    commentsSection.append(createElement("h4", "comments-heading",
      "Comments (" + idea.comments.length + ")"));
    const comments = createElement("div", "comment-list");
    idea.comments.forEach(comment => {
      const row = createElement("div", "comment");
      const content = createElement("p", "", comment.text);
      const byline = createElement("small", "", comment.name + " · " + formatDate(comment.createdAt));
      row.append(content, byline);
      if (currentUser && comment.userId === currentUser.id) {
        const removeComment = createElement("button", "comment-delete", "Remove");
        removeComment.type = "button";
        removeComment.addEventListener("click", () => {
          idea.comments = idea.comments.filter(item => item.id !== comment.id);
          saveIdeas();
          displayIdeas();
        });
        row.append(removeComment);
      }
      comments.append(row);
    });
    commentsSection.append(comments);

    if (currentUser) {
      const commentForm = createElement("form", "comment-form");
      const input = createElement("input", "comment-input");
      input.type = "text";
      input.maxLength = 300;
      input.placeholder = "Write a thoughtful comment...";
      input.setAttribute("aria-label", "Comment on " + idea.title);
      const submit = createElement("button", "comment-submit", "Comment");
      submit.type = "submit";
      commentForm.append(input, submit);
      commentForm.addEventListener("submit", event => {
        event.preventDefault();
        const text = input.value.trim();
        if (!text) return;
        const comment = {
          id: "comment-" + Date.now(),
          userId: currentUser.id,
          name: currentUser.name,
          text,
          createdAt: Date.now()
        };
        idea.comments.push(comment);
        if (!isIdeaOwner(idea)) {
          notifications.unshift({
            id: "notification-" + Date.now(),
            recipientId: idea.ownerId || null,
            recipientName: idea.name,
            ideaId: idea.id,
            ideaTitle: idea.title,
            text: currentUser.name + " commented on your idea.",
            createdAt: Date.now(),
            read: false
          });
          saveNotifications();
        }
        saveIdeas();
        displayIdeas();
        updateNotificationBadge();
      });
      commentsSection.append(commentForm);
    } else {
      const signIn = createElement("button", "text-button", "Log in to comment");
      signIn.type = "button";
      signIn.addEventListener("click", openAuth);
      commentsSection.append(signIn);
    }
    card.append(commentsSection);
    ideaList.append(card);
  });
}

function showNotifications() {
  notificationList.replaceChildren();
  const mine = notifications.filter(item =>
    item.recipientId === currentUser.id || item.recipientName === currentUser.name
  );
  if (!mine.length) {
    notificationList.append(createElement("p", "empty-state", "You’re all caught up."));
  } else {
    mine.forEach(item => {
      const notification = createElement("button",
        "notification-item" + (item.read ? "" : " unread"), item.text);
      notification.type = "button";
      notification.append(createElement("small", "", item.ideaTitle + " · " + formatDate(item.createdAt)));
      notification.addEventListener("click", () => {
        item.read = true;
        saveNotifications();
        updateNotificationBadge();
        notificationsDialog.close();
        const target = document.getElementById("idea-" + item.ideaId);
        if (target) target.scrollIntoView({ behavior: "smooth", block: "center" });
      });
      notificationList.append(notification);
    });
  }
  updateNotificationBadge();
  notificationsDialog.showModal();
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
  const tags = [...new Set(tagsInput.value.split(",").map(tag =>
    tag.trim().replace(/^#/, "").toLowerCase()
  ).filter(Boolean))].slice(0, 8);

  if (editingIdeaId !== null) {
    const idea = ideas.find(item => item.id === editingIdeaId);
    if (!idea || !isIdeaOwner(idea)) {
      formError.textContent = "You can only edit your own ideas.";
      resetIdeaForm();
      return;
    }
    idea.title = title;
    idea.description = description;
    idea.category = categoryInput.value;
    idea.tags = tags;
    idea.updatedAt = Date.now();
  } else {
    ideas.unshift({
      id: Date.now(),
      ownerId: currentUser.id,
      name: currentUser.name,
      title,
      description,
      category: categoryInput.value,
      tags,
      comments: [],
      likes: 0,
      likedBy: [],
      createdAt: Date.now()
    });
  }

  saveIdeas();
  resetIdeaForm();
  displayIdeas();
});

descriptionInput.addEventListener("input", () => {
  characterCount.textContent = descriptionInput.value.length + " / 500";
});
document.getElementById("cancelEdit").addEventListener("click", resetIdeaForm);
document.getElementById("heroButton").addEventListener("click", () => {
  if (!currentUser) openAuth();
  else titleInput.focus();
});
searchInput.addEventListener("input", displayIdeas);
categoryFilter.addEventListener("change", displayIdeas);
sortIdeas.addEventListener("change", displayIdeas);

authButton.addEventListener("click", () => {
  if (currentUser) {
    currentUser = null;
    sessionStorage.removeItem("ideasHubUser");
    updateAccountUI();
    displayIdeas();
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
  let user;
  if (isSignup) {
    if (users.some(item => item.name.toLowerCase() === name.toLowerCase())) {
      authError.textContent = "That name is already registered.";
      return;
    }
    user = { id: "user-" + Date.now(), name, password, bio: "" };
    users.push(user);
    saveUsers();
  } else {
    user = users.find(item =>
      item.name.toLowerCase() === name.toLowerCase() && item.password === password
    );
    if (!user) {
      authError.textContent = "Name or password is incorrect.";
      return;
    }
    if (!user.id) {
      user.id = "user-" + Date.now();
      saveUsers();
    }
  }
  currentUser = { id: user.id, name: user.name };
  sessionStorage.setItem("ideasHubUser", JSON.stringify(currentUser));
  authDialog.close();
  updateAccountUI();
  displayIdeas();
});

profileButton.addEventListener("click", () => {
  const user = users.find(item => item.id === currentUser.id);
  profileName.value = currentUser.name;
  profileBio.value = user ? user.bio : "";
  profileError.textContent = "";
  profileDialog.showModal();
});

profileForm.addEventListener("submit", event => {
  event.preventDefault();
  const nextName = profileName.value.trim();
  if (!nextName) {
    profileError.textContent = "Please enter a display name.";
    return;
  }
  const user = users.find(item => item.id === currentUser.id);
  if (users.some(item => item.id !== currentUser.id &&
    item.name.toLowerCase() === nextName.toLowerCase())) {
    profileError.textContent = "That display name is already in use.";
    return;
  }
  if (user) {
    const previousName = user.name;
    user.name = nextName;
    user.bio = profileBio.value.trim();
    ideas.forEach(idea => {
      if (idea.ownerId === user.id || idea.name.toLowerCase() === previousName.toLowerCase()) {
        idea.name = nextName;
        if (!idea.ownerId) idea.ownerId = user.id;
      }
    });
    notifications.forEach(item => {
      if (item.recipientId === user.id || item.recipientName === previousName) item.recipientName = nextName;
    });
    saveUsers();
    saveIdeas();
    saveNotifications();
  }
  currentUser.name = nextName;
  sessionStorage.setItem("ideasHubUser", JSON.stringify(currentUser));
  profileDialog.close();
  updateAccountUI();
  displayIdeas();
});

notificationsButton.addEventListener("click", showNotifications);
document.getElementById("markReadButton").addEventListener("click", () => {
  notifications.forEach(item => {
    if (item.recipientId === currentUser.id || item.recipientName === currentUser.name) item.read = true;
  });
  saveNotifications();
  notificationList.querySelectorAll(".notification-item").forEach(item => item.classList.remove("unread"));
  updateNotificationBadge();
});
document.querySelectorAll("[data-close-dialog]").forEach(button => {
  button.addEventListener("click", () => document.getElementById(button.dataset.closeDialog).close());
});
document.getElementById("closeAuth").addEventListener("click", () => authDialog.close());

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

updateAccountUI();
displayIdeas();
