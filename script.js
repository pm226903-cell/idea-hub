import { initializeApp } from "https://www.gstatic.com/firebasejs/13.4.0/firebase-app.js";
import {
  browserLocalPersistence,
  createUserWithEmailAndPassword,
  getAuth,
  onAuthStateChanged,
  setPersistence,
  signInWithEmailAndPassword,
  signOut,
  updateProfile
} from "https://www.gstatic.com/firebasejs/13.4.0/firebase-auth.js";
import {
  addDoc,
  collection,
  deleteDoc,
  doc,
  getDoc,
  getDocs,
  getFirestore,
  onSnapshot,
  runTransaction,
  serverTimestamp,
  setDoc,
  Timestamp,
  updateDoc,
  writeBatch
} from "https://www.gstatic.com/firebasejs/13.4.0/firebase-firestore.js";

const firebaseConfig = {
  apiKey: "AIzaSyBSgdetTMmwlIz9YBdroVZogoxBJ6ZTFFY",
  authDomain: "idea-hub-21950.firebaseapp.com",
  projectId: "idea-hub-21950",
  storageBucket: "idea-hub-21950.firebasestorage.app",
  messagingSenderId: "140693364912",
  appId: "1:140693364912:web:919204a2527a554bde5b75",
  measurementId: "G-27T3GNCYCY"
};

const firebaseApp = initializeApp(firebaseConfig);
const auth = getAuth(firebaseApp);
const db = getFirestore(firebaseApp);

const titleInput = document.getElementById("ideaTitle");
const descriptionInput = document.getElementById("ideaDescription");
const categoryInput = document.getElementById("ideaCategory");
const tagsInput = document.getElementById("ideaTags");
const ideaList = document.getElementById("ideaList");
const searchInput = document.getElementById("searchInput");
const categoryFilter = document.getElementById("categoryFilter");
const ideaForm = document.getElementById("ideaForm");
const formError = document.getElementById("formError");
const appError = document.getElementById("appError");
const characterCount = document.getElementById("characterCount");
const ideaCount = document.getElementById("ideaCount");
const sortIdeas = document.getElementById("sortIdeas");
const authDialog = document.getElementById("authDialog");
const authForm = document.getElementById("authForm");
const authName = document.getElementById("authName");
const authNameRow = document.getElementById("authNameRow");
const authEmail = document.getElementById("authEmail");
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
const localIdeasNotice = document.getElementById("localIdeasNotice");
const importLocalIdeasButton = document.getElementById("importLocalIdeasButton");

let installPrompt = null;
let editingIdeaId = null;
let currentUser = null;
let isSignup = false;
let ideas = [];
let notifications = [];
let profiles = new Map();
let commentsCache = new Map();
let ideasUnsubscribe = null;
let profilesUnsubscribe = null;
let notificationsUnsubscribe = null;
let authStateVersion = 0;

function showAppError(message) {
  appError.textContent = message || "";
}

function timestampToMillis(value) {
  if (value && typeof value.toMillis === "function") return value.toMillis();
  if (value instanceof Date) return value.getTime();
  return Number.isFinite(value) ? value : Date.now();
}

function firebaseErrorMessage(error) {
  const messages = {
    "auth/email-already-in-use": "That email already has an account. Log in instead.",
    "auth/invalid-email": "Enter a valid email address.",
    "auth/invalid-credential": "The email or password is incorrect.",
    "auth/user-disabled": "This account has been disabled.",
    "auth/weak-password": "Choose a password with at least six characters.",
    "auth/unauthorized-domain": "This website is not yet authorized for Firebase sign-in.",
    "auth/network-request-failed": "Could not reach Firebase. Check your internet connection."
  };
  return messages[error.code] || "Firebase could not complete that request. Please try again.";
}

function readLocalIdeas() {
  try {
    const savedIdeas = JSON.parse(localStorage.getItem("ideasHubIdeas") || "null");
    if (Array.isArray(savedIdeas) && savedIdeas.length) return savedIdeas;
    const legacyIdeas = JSON.parse(localStorage.getItem("ideasHub") || "null");
    return Array.isArray(legacyIdeas) ? legacyIdeas : [];
  } catch (error) {
    console.error("Could not read locally saved ideas.", error);
    showAppError("Some ideas saved on this device could not be read.");
    return [];
  }
}

function updateLocalIdeasNotice() {
  if (!currentUser) {
    localIdeasNotice.hidden = true;
    return;
  }
  const marker = "ideasHubImported_" + currentUser.id;
  const localIdeas = readLocalIdeas().filter(idea =>
    idea && typeof idea.title === "string" && typeof idea.description === "string"
  );
  localIdeasNotice.hidden = !localIdeas.length || localStorage.getItem(marker) === "true";
  if (localIdeas.length) {
    document.getElementById("localIdeasCount").textContent =
      localIdeas.length + (localIdeas.length === 1 ? " idea" : " ideas");
  }
}

function createElement(tag, className, text) {
  const element = document.createElement(tag);
  if (className) element.className = className;
  if (text !== undefined) element.textContent = text;
  return element;
}

function isIdeaOwner(idea) {
  return Boolean(currentUser && (
    idea.ownerId === currentUser.id ||
    idea.authorId === currentUser.id
  ));
}

function updateAccountUI() {
  welcomeUser.textContent = currentUser ? "Hi, " + currentUser.name : "";
  authButton.textContent = currentUser ? "Log out" : "Log in";
  profileButton.hidden = !currentUser;
  notificationsButton.hidden = !currentUser;
  updateNotificationBadge();
  updateLocalIdeasNotice();
}

function updateNotificationBadge() {
  const unread = currentUser ? notifications.filter(item => !item.read).length : 0;
  notificationCount.textContent = String(unread);
  notificationCount.hidden = unread === 0;
  notificationsButton.setAttribute(
    "aria-label",
    unread ? "Notifications, " + unread + " unread" : "Notifications"
  );
}

function setAuthMode(signup) {
  isSignup = signup;
  authNameRow.hidden = !signup;
  authName.required = signup;
  authPassword.minLength = signup ? 6 : 1;
  authPassword.placeholder = signup ? "At least 6 characters" : "Your password";
  authTitle.textContent = signup ? "Create account" : "Log in";
  authSubmit.textContent = signup ? "Create account" : "Log in";
  toggleAuth.textContent = signup
    ? "Already have an account? Log in"
    : "New here? Create an account";
  authError.textContent = "";
}

function openAuth() {
  setAuthMode(false);
  authName.value = "";
  authEmail.value = "";
  authPassword.value = "";
  authDialog.showModal();
  authEmail.focus();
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
  return new Date(timestampToMillis(timestamp)).toLocaleDateString(undefined, {
    month: "short",
    day: "numeric"
  });
}

function normalizeIdea(snapshot) {
  const data = snapshot.data();
  return {
    ...data,
    id: snapshot.id,
    ownerId: data.ownerId || data.authorId || "",
    authorId: data.authorId || data.ownerId || "",
    name: data.name || data.author || "Community member",
    likes: Number.isFinite(data.likes) ? data.likes : 0,
    likedBy: Array.isArray(data.likedBy) ? [...new Set(data.likedBy)] : [],
    tags: Array.isArray(data.tags) ? data.tags : [],
    comments: Array.isArray(data.comments) ? data.comments : [],
    createdAt: timestampToMillis(data.createdAt)
  };
}

function normalizeComment(snapshot) {
  const data = snapshot.data();
  return { ...data, id: snapshot.id, createdAt: timestampToMillis(data.createdAt) };
}

function loadCloudComments(ideaId) {
  if (!commentsCache.has(ideaId)) {
    const request = getDocs(collection(db, "ideas", ideaId, "comments"))
      .then(snapshot => snapshot.docs.map(normalizeComment)
        .sort((a, b) => a.createdAt - b.createdAt))
      .catch(error => {
        commentsCache.delete(ideaId);
        throw error;
      });
    commentsCache.set(ideaId, request);
  }
  return commentsCache.get(ideaId);
}

function renderCommentRows(container, idea, cloudComments) {
  container.replaceChildren();
  const legacyComments = idea.comments.map(comment => ({ ...comment, legacy: true }));
  [...legacyComments, ...cloudComments].forEach(comment => {
    if (typeof comment.text !== "string") return;
    const row = createElement("div", "comment");
    const content = createElement("p", "", comment.text);
    const byline = createElement(
      "small",
      "",
      (comment.name || "Community member") + " · " + formatDate(comment.createdAt)
    );
    row.append(content, byline);
    if (!comment.legacy && currentUser && comment.userId === currentUser.id) {
      const removeComment = createElement("button", "comment-delete", "Remove");
      removeComment.type = "button";
      removeComment.addEventListener("click", async () => {
        try {
          await deleteDoc(doc(db, "ideas", idea.id, "comments", comment.id));
          commentsCache.delete(idea.id);
          displayIdeas();
        } catch (error) {
          console.error("Could not remove the comment.", error);
          showAppError("Could not remove that comment. Please try again.");
        }
      });
      row.append(removeComment);
    }
    container.append(row);
  });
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
    const authorUser = profiles.get(idea.ownerId || idea.authorId);
    const authorName = authorUser && authorUser.name || idea.name || "Community member";
    const authorBio = authorUser && authorUser.bio || "Community member";
    const top = createElement("div", "card-top");
    const avatar = createElement("div", "avatar", authorName.charAt(0).toUpperCase());
    const meta = createElement("div", "card-meta");
    meta.append(
      createElement("strong", "", authorName),
      createElement("span", "", authorBio)
    );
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
    likeButton.addEventListener("click", async () => {
      if (!currentUser) {
        openAuth();
        return;
      }
      try {
        const ideaRef = doc(db, "ideas", idea.id);
        await runTransaction(db, async transaction => {
          const snapshot = await transaction.get(ideaRef);
          if (!snapshot.exists()) throw new Error("The idea no longer exists.");
          const data = snapshot.data();
          const likedBy = Array.isArray(data.likedBy) ? [...new Set(data.likedBy)] : [];
          const likedIndex = likedBy.indexOf(currentUser.id);
          const likes = Number.isFinite(data.likes) ? data.likes : 0;
          if (likedIndex === -1) {
            likedBy.push(currentUser.id);
            transaction.update(ideaRef, { likes: likes + 1, likedBy });
          } else {
            likedBy.splice(likedIndex, 1);
            transaction.update(ideaRef, { likes: Math.max(0, likes - 1), likedBy });
          }
        });
      } catch (error) {
        console.error("Could not update the idea's like.", error);
        showAppError("Could not update that like. Please try again.");
      }
    });
    actions.append(likeButton);

    if (isIdeaOwner(idea)) {
      const editButton = createElement("button", "secondary-button", "Edit");
      editButton.type = "button";
      editButton.addEventListener("click", () => startEditing(idea));
      const deleteButton = createElement("button", "delete-button", "Delete");
      deleteButton.type = "button";
      deleteButton.addEventListener("click", async () => {
        if (!window.confirm("Delete this idea and its comments?")) return;
        try {
          const commentSnapshot = await getDocs(collection(db, "ideas", idea.id, "comments"));
          for (let start = 0; start < commentSnapshot.docs.length; start += 450) {
            const batch = writeBatch(db);
            commentSnapshot.docs.slice(start, start + 450).forEach(comment =>
              batch.delete(comment.ref)
            );
            await batch.commit();
          }
          const ownNotifications = await getDocs(
            collection(db, "users", currentUser.id, "notifications")
          );
          const relatedNotifications = ownNotifications.docs.filter(item =>
            item.data().ideaId === idea.id
          );
          for (let start = 0; start < relatedNotifications.length; start += 450) {
            const batch = writeBatch(db);
            relatedNotifications.slice(start, start + 450).forEach(item =>
              batch.delete(item.ref)
            );
            await batch.commit();
          }
          await deleteDoc(doc(db, "ideas", idea.id));
          commentsCache.delete(idea.id);
          showAppError("");
        } catch (error) {
          console.error("Could not delete the idea.", error);
          showAppError("Could not delete that idea and its comments. Please try again.");
        }
      });
      actions.append(editButton, deleteButton);
    }
    card.append(actions);

    const commentsSection = createElement("section", "comments-section");
    const commentHeading = createElement("h4", "comments-heading", "Comments");
    const comments = createElement("div", "comment-list");
    commentsSection.append(commentHeading, comments);
    renderCommentRows(comments, idea, []);
    loadCloudComments(idea.id).then(cloudComments => {
      if (!comments.isConnected) return;
      renderCommentRows(comments, idea, cloudComments);
      commentHeading.textContent =
        "Comments (" + (idea.comments.length + cloudComments.length) + ")";
    }).catch(error => {
      console.error("Could not load comments.", error);
      showAppError("Could not load comments for one or more ideas.");
    });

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
      commentForm.addEventListener("submit", async event => {
        event.preventDefault();
        const text = input.value.trim();
        if (!text) return;
        submit.disabled = true;
        try {
          await addDoc(collection(db, "ideas", idea.id, "comments"), {
            userId: currentUser.id,
            name: currentUser.name,
            text,
            createdAt: serverTimestamp()
          });
          input.value = "";
          commentsCache.delete(idea.id);
          displayIdeas();
          if (!isIdeaOwner(idea)) {
            try {
              await addDoc(collection(db, "users", idea.ownerId, "notifications"), {
                actorId: currentUser.id,
                actorName: currentUser.name,
                ideaId: idea.id,
                ideaTitle: idea.title,
                text: currentUser.name + " commented on your idea.",
                createdAt: serverTimestamp(),
                read: false
              });
            } catch (error) {
              console.error("The comment was saved, but its notification failed.", error);
              showAppError("Your comment was saved, but the idea owner was not notified.");
            }
          }
        } catch (error) {
          console.error("Could not save the comment.", error);
          showAppError("Could not save your comment. Please try again.");
        } finally {
          submit.disabled = false;
        }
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
  if (!notifications.length) {
    notificationList.append(createElement("p", "empty-state", "You’re all caught up."));
  } else {
    notifications.forEach(item => {
      const notification = createElement("button",
        "notification-item" + (item.read ? "" : " unread"), item.text);
      notification.type = "button";
      notification.append(createElement("small", "",
        item.ideaTitle + " · " + formatDate(item.createdAt)));
      notification.addEventListener("click", async () => {
        try {
          if (!item.read) {
            await updateDoc(
              doc(db, "users", currentUser.id, "notifications", item.id),
              { read: true }
            );
          }
          notificationsDialog.close();
          const target = document.getElementById("idea-" + item.ideaId);
          if (target) target.scrollIntoView({ behavior: "smooth", block: "center" });
        } catch (error) {
          console.error("Could not mark the notification as read.", error);
          showAppError("Could not update that notification. Please try again.");
        }
      });
      notificationList.append(notification);
    });
  }
  updateNotificationBadge();
  notificationsDialog.showModal();
}

async function importLocalIdeas() {
  if (!currentUser) return;
  const localIdeas = readLocalIdeas().filter(idea =>
    idea && typeof idea.title === "string" && typeof idea.description === "string"
  );
  if (!localIdeas.length) {
    updateLocalIdeasNotice();
    return;
  }
  const accepted = window.confirm(
    "Upload " + localIdeas.length + " idea(s) from this device to your Firebase account? " +
    "This keeps the local copies on this device. Existing local account passwords are not uploaded."
  );
  if (!accepted) return;

  importLocalIdeasButton.disabled = true;
  try {
    for (let index = 0; index < localIdeas.length; index++) {
      const idea = localIdeas[index];
      const localId = encodeURIComponent(String(idea.id || index)).slice(0, 120);
      const importId = "local-" + currentUser.id + "-" + localId;
      const ideaRef = doc(db, "ideas", importId);
      if ((await getDoc(ideaRef)).exists()) continue;
      const tags = Array.isArray(idea.tags) ? idea.tags.filter(tag => typeof tag === "string") : [];
      const comments = Array.isArray(idea.comments) ? idea.comments
        .filter(comment => comment && typeof comment.text === "string")
        .map(comment => ({
          name: typeof comment.name === "string" ? comment.name : "Community member",
          text: comment.text.slice(0, 300),
          createdAt: Timestamp.fromMillis(timestampToMillis(comment.createdAt))
        })) : [];
      await setDoc(ideaRef, {
        title: idea.title.slice(0, 100),
        description: idea.description.slice(0, 500),
        category: typeof idea.category === "string" ? idea.category : "Community",
        tags: tags.slice(0, 8),
        name: typeof idea.name === "string" ? idea.name : currentUser.name,
        author: typeof idea.name === "string" ? idea.name : currentUser.name,
        ownerId: currentUser.id,
        authorId: currentUser.id,
        likes: Number.isFinite(idea.likes) ? Math.max(0, idea.likes) : 0,
        likedBy: [],
        comments,
        createdAt: Timestamp.fromMillis(timestampToMillis(idea.createdAt))
      });
    }
    localStorage.setItem("ideasHubImported_" + currentUser.id, "true");
    showAppError("");
    updateLocalIdeasNotice();
  } catch (error) {
    console.error("Could not import all device ideas.", error);
    showAppError("Some ideas could not be uploaded. You can try importing again.");
  } finally {
    importLocalIdeasButton.disabled = false;
  }
}

ideaForm.addEventListener("submit", async event => {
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

  try {
    if (editingIdeaId !== null) {
      const idea = ideas.find(item => item.id === editingIdeaId);
      if (!idea || !isIdeaOwner(idea)) {
        formError.textContent = "You can only edit your own ideas.";
        resetIdeaForm();
        return;
      }
      await updateDoc(doc(db, "ideas", idea.id), {
        title,
        description,
        category: categoryInput.value,
        tags,
        updatedAt: serverTimestamp()
      });
    } else {
      await addDoc(collection(db, "ideas"), {
        ownerId: currentUser.id,
        authorId: currentUser.id,
        name: currentUser.name,
        author: currentUser.name,
        title,
        description,
        category: categoryInput.value,
        tags,
        likes: 0,
        likedBy: [],
        comments: [],
        createdAt: serverTimestamp()
      });
    }
    showAppError("");
    resetIdeaForm();
  } catch (error) {
    console.error("Could not save the idea.", error);
    formError.textContent = "Could not save your idea online. Please try again.";
  }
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
importLocalIdeasButton.addEventListener("click", importLocalIdeas);

authButton.addEventListener("click", async () => {
  if (!currentUser) {
    openAuth();
    return;
  }
  try {
    await signOut(auth);
  } catch (error) {
    console.error("Could not sign out.", error);
    showAppError("Could not sign out. Please try again.");
  }
});

toggleAuth.addEventListener("click", () => setAuthMode(!isSignup));

authForm.addEventListener("submit", async event => {
  event.preventDefault();
  authError.textContent = "";
  const email = authEmail.value.trim();
  const password = authPassword.value;
  if (!email || (isSignup && (!authName.value.trim() || password.length < 6))) {
    authError.textContent = isSignup
      ? "Enter your name, a valid email, and a password with at least 6 characters."
      : "Enter your email and password.";
    return;
  }
  authSubmit.disabled = true;
  try {
    if (isSignup) {
      const name = authName.value.trim();
      const credential = await createUserWithEmailAndPassword(auth, email, password);
      await updateProfile(credential.user, { displayName: name });
      await setDoc(doc(db, "users", credential.user.uid), {
        name,
        bio: "",
        createdAt: serverTimestamp()
      });
    } else {
      await signInWithEmailAndPassword(auth, email, password);
    }
    authDialog.close();
    authPassword.value = "";
  } catch (error) {
    console.error("Firebase sign-in failed.", error);
    authError.textContent = firebaseErrorMessage(error);
  } finally {
    authSubmit.disabled = false;
  }
});

profileButton.addEventListener("click", async () => {
  if (!currentUser) return;
  try {
    const userSnapshot = await getDoc(doc(db, "users", currentUser.id));
    const profile = userSnapshot.exists() ? userSnapshot.data() : {};
    profileName.value = profile.name || currentUser.name;
    profileBio.value = profile.bio || "";
    profileError.textContent = "";
    profileDialog.showModal();
  } catch (error) {
    console.error("Could not load the profile.", error);
    showAppError("Could not load your profile. Please try again.");
  }
});

profileForm.addEventListener("submit", async event => {
  event.preventDefault();
  const nextName = profileName.value.trim();
  if (!nextName) {
    profileError.textContent = "Please enter a display name.";
    return;
  }
  try {
    await setDoc(doc(db, "users", currentUser.id), {
      name: nextName,
      bio: profileBio.value.trim(),
      updatedAt: serverTimestamp()
    }, { merge: true });
    currentUser.name = nextName;
    updateAccountUI();
    displayIdeas();
    try {
      await updateProfile(auth.currentUser, { displayName: nextName });
    } catch (error) {
      console.error("Profile was saved, but Firebase Auth display name failed to update.", error);
      showAppError("Your profile was saved, but its sign-in display name could not be updated.");
    }
    profileDialog.close();
  } catch (error) {
    console.error("Could not save the profile.", error);
    profileError.textContent = "Could not save your profile online. Please try again.";
  }
});

notificationsButton.addEventListener("click", showNotifications);
document.getElementById("markReadButton").addEventListener("click", async () => {
  if (!currentUser) return;
  try {
    await Promise.all(notifications.filter(item => !item.read).map(item =>
      updateDoc(doc(db, "users", currentUser.id, "notifications", item.id), { read: true })
    ));
  } catch (error) {
    console.error("Could not mark notifications as read.", error);
    showAppError("Could not update all notifications. Please try again.");
  }
});

document.querySelectorAll("[data-close-dialog]").forEach(button => {
  button.addEventListener("click", () =>
    document.getElementById(button.dataset.closeDialog).close()
  );
});
document.getElementById("closeAuth").addEventListener("click", () => authDialog.close());

setAuthMode(false);
setPersistence(auth, browserLocalPersistence).catch(error => {
  console.error("Could not set persistent Firebase sign-in.", error);
  showAppError("Firebase could not remember your sign-in on this device.");
});

ideasUnsubscribe = onSnapshot(collection(db, "ideas"), snapshot => {
  ideas = snapshot.docs.map(normalizeIdea);
  showAppError("");
  displayIdeas();
}, error => {
  console.error("Could not load ideas from Firestore.", error);
  showAppError("Could not load online ideas. Check your connection and try again.");
});

profilesUnsubscribe = onSnapshot(collection(db, "users"), snapshot => {
  profiles = new Map(snapshot.docs.map(item => [item.id, item.data()]));
  displayIdeas();
}, error => {
  console.error("Could not load public profiles.", error);
  showAppError("Ideas loaded, but profile details could not be loaded.");
});

onAuthStateChanged(auth, async firebaseUser => {
  const version = ++authStateVersion;
  if (notificationsUnsubscribe) {
    notificationsUnsubscribe();
    notificationsUnsubscribe = null;
  }
  notifications = [];
  currentUser = firebaseUser ? {
    id: firebaseUser.uid,
    name: firebaseUser.displayName || (firebaseUser.email || "").split("@")[0] || "Community member",
    email: firebaseUser.email || ""
  } : null;
  updateAccountUI();
  displayIdeas();
  if (!firebaseUser) return;

  try {
    const userRef = doc(db, "users", firebaseUser.uid);
    const profileSnapshot = await getDoc(userRef);
    if (version !== authStateVersion) return;
    const profile = profileSnapshot.exists() ? profileSnapshot.data() : {};
    const name = profile.name || firebaseUser.displayName ||
      (firebaseUser.email || "").split("@")[0] || "Community member";
    if (!profileSnapshot.exists()) {
      await setDoc(userRef, { name, bio: "", createdAt: serverTimestamp() });
    }
    if (version !== authStateVersion) return;
    currentUser = { id: firebaseUser.uid, name, email: firebaseUser.email || "" };
    notificationsUnsubscribe = onSnapshot(
      collection(db, "users", firebaseUser.uid, "notifications"),
      snapshot => {
        notifications = snapshot.docs.map(item => ({
          ...item.data(),
          id: item.id,
          createdAt: timestampToMillis(item.data().createdAt)
        })).sort((a, b) => b.createdAt - a.createdAt);
        updateNotificationBadge();
      },
      error => {
        console.error("Could not load notifications.", error);
        showAppError("Your account is signed in, but notifications could not be loaded.");
      }
    );
    updateAccountUI();
    displayIdeas();
  } catch (error) {
    console.error("Could not load the signed-in user's profile.", error);
    showAppError("Your account is signed in, but its profile could not be loaded.");
  }
});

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
    navigator.serviceWorker.register("./service-worker.js?v=9").catch(error => {
      console.error("Service worker registration failed.", error);
      showAppError("The app opened, but offline installation support could not start.");
    });
  });
}
