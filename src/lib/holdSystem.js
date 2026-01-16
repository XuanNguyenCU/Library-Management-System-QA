const NotificationSystem = require('./notificationSystem');

class HoldSystem {
  constructor(catalogue, notifications) {
    this.catalogue = catalogue;
    this.notifications = notifications || new NotificationSystem();
    this.holds = {};              // borrower -> [titles]
    this.holdQueue = {};          // title -> [borrowers]
    this.borrowerBookCounts = {}; // kept for compatibility if you ever want it
    this.returnedToMainMenu = false;
  }

  setBorrowedCount(borrower, count) {
    const b = this.sanitizeBorrower(borrower);
    this.borrowerBookCounts[b] = count;
  }

  offerHoldOption(borrower, bookTitle) {
    const b = this.sanitizeBorrower(borrower);
    const t = this.sanitizeTitle(bookTitle);

    const book = this.findBook(t);
    if (!book) return 'Book not found.';

    const status = (book.getStatus() || '').toLowerCase();

    // If they effectively already have the book
    if (this.isBookMarkedAvailable(t, this.notifications, status)) {
      this.returnedToMainMenu = true;
      return 'You already have this book checked out.';
    }

    if (this.notifications.hasBorrowedBook(b, t)) {
      this.returnedToMainMenu = true;
      return 'You already have this book checked out.';
    }

    // Already has a hold on this book
    if (this.notifications.hasHold(b, t)) {
      this.returnedToMainMenu = true;
      return 'You already have a hold on this book.';
    }

    // ===== NEW SPEC: Holds allowed ONLY on unavailable books =====
    if (status === 'checked out' || status === 'on hold') {
      const msg = this.enqueueHold(b, t);
      this.returnedToMainMenu = true;
      return msg;
    }

    if (status === 'available') {
      // can’t place a hold on an available book; they should borrow instead
      this.returnedToMainMenu = true;
      return 'Cannot place a hold on an available book. Please borrow it instead.';
    }

    // Fallback for any odd status
    return 'No action taken.';
  }

  enqueueHold(borrower, bookTitle) {
    const b = this.sanitizeBorrower(borrower);
    const t = this.sanitizeTitle(bookTitle);

    if (!this.holdQueue[t]) {
      this.holdQueue[t] = [];
    }
    const queue = this.holdQueue[t];

    if (!queue.includes(b)) {
      queue.push(b);
      if (!this.holds[b]) {
        this.holds[b] = [];
      }
      this.holds[b].push(t);
      this.notifications.addHold(b, t);
    }

    const idx = queue.indexOf(b);
    const position = idx < 0 ? queue.length : idx + 1; // 1-based, never 0

    if (position === 1) {
      return `The book ${t} is placed on hold for borrower ${b}.`;
    } else {
      return `The book ${t} is placed on hold for borrower ${b}. You have been added to the hold queue at position #${position}.`;
    }
  }

  findBook(title) {
    const t = this.sanitizeTitle(title);
    for (let i = 0; i < this.catalogue.getCatalogueSize(); i++) {
      const book = this.catalogue.getBook(i);
      if (book.getTitle().toLowerCase() === t.toLowerCase()) {
        return book;
      }
    }
    return null;
  }

  isBookMarkedAvailable(bookTitle, notifications, status) {
    // Mirrors the Java reflection logic by checking an internal set
    try {
      return (
        status === 'checked out' &&
        notifications.availableBooks &&
        notifications.availableBooks.has(bookTitle)
      );
    } catch (e) {
      return false;
    }
  }

  /** 1-based position; -1 if absent/no queue. */
  getQueuePosition(borrower, bookTitle) {
    const t = this.sanitizeTitle(bookTitle);
    const q = this.holdQueue[t];
    if (!q || q.length === 0) return -1;
    const idx = q.indexOf(this.sanitizeBorrower(borrower));
    return idx < 0 ? -1 : idx + 1;
  }

  isReturnedToMainMenu() {
    return this.returnedToMainMenu;
  }

  getHoldQueue(bookTitle) {
    const t = this.sanitizeTitle(bookTitle);
    if (!this.holdQueue[t]) {
      this.holdQueue[t] = [];
    }
    return this.holdQueue[t];
  }

  updateHoldQueue(bookTitle, updatedQueue) {
    const t = this.sanitizeTitle(bookTitle);
    const safe = updatedQueue ? [...updatedQueue] : [];
    this.holdQueue[t] = safe;
  }

  sanitizeTitle(t) {
    return (t || '').trim();
  }

  sanitizeBorrower(b) {
    return (b || '').trim();
  }
}

module.exports = HoldSystem;
