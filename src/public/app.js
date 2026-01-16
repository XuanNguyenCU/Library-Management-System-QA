async function api(path, options = {}) {
  const res = await fetch(path, {
    headers: { "Content-Type": "application/json" },
    ...options,
  });

  let data = {};
  try {
    data = await res.json();
  } catch (e) {
    data = {};
  }

  if (!res.ok) {
    return {
      error: data.error || `Request failed with status ${res.status}`,
      status: res.status,
    };
  }

  return data;
}

/* ============================================================
   DOM ELEMENTS
============================================================ */
const loginPage = document.getElementById("login-page");
const appPage = document.getElementById("app-page");

const loginBtn = document.getElementById("login-btn");
const logoutBtn = document.getElementById("logout-btn");
const loginStatus = document.getElementById("login-status");
const loginError = document.getElementById("login-error");
const currentUserEl = document.getElementById("current-user");

const booksTableBody = document.querySelector("#books-table tbody");
const refreshBooksBtn = document.getElementById("refresh-books");

const messages = document.getElementById("messages");

const borrowedCountEl = document.getElementById("borrowed-count");
const borrowedSummaryEl = document.getElementById("borrowed-summary");
const refreshBorrowedBtn = document.getElementById("refresh-borrowed");

const notificationsBtn = document.getElementById("check-notifications");
const notificationsEl = document.getElementById("notifications");

/* ============================================================
   STATE: current borrowed count (for limit logic)
============================================================ */
let currentBorrowedCount = 0;

/* ============================================================
   AUTHENTICATION
============================================================ */
loginBtn.addEventListener("click", async () => {
  const username = document.getElementById("username").value.trim();
  const password = document.getElementById("password").value.trim();

  const res = await api("/api/login", {
    method: "POST",
    body: JSON.stringify({ username, password }),
  });

  if (res.error) {
    loginError.textContent = res.error;
    messages.textContent = res.error;
  } else {
    loginError.textContent = "";
    currentUserEl.textContent = res.username;
    loginStatus.textContent = "Session active";

    // Flip pages
    loginPage.style.display = "none";
    appPage.style.display = "block";

    messages.textContent = "Login successful.";
    // First sync borrowed count, then render books (so buttons reflect limit)
    await loadBorrowed();
    await loadBooks();
    await loadNotifications(true); // silent if none
  }
});

logoutBtn.addEventListener("click", async () => {
  await api("/api/logout", { method: "POST" });

  // Clear UI
  loginStatus.textContent = "Logged out";
  messages.textContent = "You have been logged out.";
  currentUserEl.textContent = "";
  booksTableBody.innerHTML = "";
  borrowedCountEl.textContent = "0";
  borrowedSummaryEl.textContent = "";
  notificationsEl.textContent = "";
  currentBorrowedCount = 0;

  // Clear login inputs as requested
  document.getElementById("username").value = "";
  document.getElementById("password").value = "";

  // Clear any login error message
  if (loginError) {
    loginError.textContent = "";
  }

  // Flip back to login page
  appPage.style.display = "none";
  loginPage.style.display = "block";
});


/* ============================================================
   LOAD BOOKS INTO TABLE
============================================================ */
refreshBooksBtn.addEventListener("click", () => {
  loadBooks();
});

async function loadBooks() {
  const res = await api("/api/books");
  if (res.error) {
    messages.textContent = res.error;
    return;
  }

  const books = res;
  booksTableBody.innerHTML = "";

  books.forEach((book, index) => {
    const tr = document.createElement("tr");

    // --- Number column ---
    const numberTd = document.createElement("td");
    numberTd.textContent = index + 1;
    numberTd.setAttribute("data-cy", "book-index");

    // --- Title ---
    const titleTd = document.createElement("td");
    titleTd.textContent = book.title;
    titleTd.setAttribute("data-cy", "book-title");

    // --- Status ---
    const statusTd = document.createElement("td");
    statusTd.textContent = book.status;
    statusTd.setAttribute("data-cy", "book-status");

    // --- Queue Status ---
    const queueTd = document.createElement("td");
    queueTd.textContent = book.queueStatus || "";
    queueTd.setAttribute("data-cy", "queue-status");

    // --- Actions ---
    const actionsTd = document.createElement("td");

    // Borrow
    const borrowBtn = document.createElement("button");
    borrowBtn.textContent = "Borrow";
    borrowBtn.setAttribute("data-cy", `borrow-${book.title}`);
    borrowBtn.addEventListener("click", async () => {
      const result = await api("/api/borrow", {
        method: "POST",
        body: JSON.stringify({ title: book.title }),
      });
      messages.textContent =
        result.message || result.error || JSON.stringify(result);
      // Update count then re-render books based on new count
      await loadBorrowed();
      await loadBooks();
    });

    // Return
    const returnBtn = document.createElement("button");
    returnBtn.textContent = "Return";
    returnBtn.setAttribute("data-cy", `return-${book.title}`);
    returnBtn.addEventListener("click", async () => {
      const result = await api("/api/return", {
        method: "POST",
        body: JSON.stringify({ title: book.title }),
      });
      messages.textContent =
        result.message || result.error || JSON.stringify(result);
      await loadBorrowed();
      await loadBooks();
    });

    // Hold
    const holdBtn = document.createElement("button");
    holdBtn.textContent = "Place Hold";
    holdBtn.setAttribute("data-cy", `hold-${book.title}`);
    holdBtn.addEventListener("click", async () => {
      const result = await api("/api/hold", {
        method: "POST",
        body: JSON.stringify({ title: book.title }),
      });
      messages.textContent =
        result.message || result.error || JSON.stringify(result);
      // Holds don't change borrow count, but re-load to refresh status/queue
      await loadBorrowed();
      await loadBooks();
    });

    const isAvailable = book.status === "Available";
    const isCheckedOut = book.status === "Checked Out";

    // Borrowing: system prevents borrowing when count >= 3
    if (currentBorrowedCount >= 3) {
      borrowBtn.disabled = true;
      borrowBtn.title = "You have reached your 3-book borrowing limit.";
    }

    // Also disable borrowing if the book is checked out
    if (isCheckedOut) {
      borrowBtn.disabled = true;
      borrowBtn.title = "This book is currently checked out and cannot be borrowed.";
    }

    // Holds: allowed ONLY on unavailable books (Checked Out / On Hold)
    if (isAvailable) {
      holdBtn.disabled = true;
      holdBtn.title = "Holds can only be placed on unavailable books.";
    }

    actionsTd.appendChild(borrowBtn);
    actionsTd.appendChild(returnBtn);
    actionsTd.appendChild(holdBtn);

    tr.appendChild(numberTd);
    tr.appendChild(titleTd);
    tr.appendChild(statusTd);
    tr.appendChild(queueTd);
    tr.appendChild(actionsTd);

    booksTableBody.appendChild(tr);
  });
}

/* ============================================================
   BORROWED BOOKS
============================================================ */
refreshBorrowedBtn.addEventListener("click", () => {
  loadBorrowed();
});

async function loadBorrowed() {
  const res = await api("/api/borrowed");
  if (res.error) {
    borrowedSummaryEl.textContent = res.error;
    borrowedCountEl.textContent = "0";
    currentBorrowedCount = 0;
    return;
  }

  const summary = res.summary || "";
  borrowedSummaryEl.textContent = summary;

  // Extract count: "You currently have X borrowed book(s):"
  let count = 0;
  const match = summary.match(/You currently have (\d+) borrowed book/);
  if (match) {
    count = parseInt(match[1], 10);
  }

  currentBorrowedCount = count; // sync JS state
  borrowedCountEl.textContent = String(count);
}

/* ============================================================
   NOTIFICATIONS
============================================================ */
notificationsBtn.addEventListener("click", () => {
  loadNotifications(false); // false = show "No notifications." message
});

async function loadNotifications(silentIfNone) {
  const res = await api("/api/notifications");
  if (res.error) {
    if (!silentIfNone) {
      notificationsEl.textContent = res.error;
    }
    return;
  }

  if (!res.notifications) {
    if (!silentIfNone) {
      notificationsEl.textContent = "No notifications.";
    }
  } else {
    notificationsEl.textContent = res.notifications;
  }
}

/* ============================================================
   INITIAL PAGE LOAD
============================================================ */
loginPage.style.display = "block";
appPage.style.display = "none";
loadBooks();  // table is hidden on login page
