class NotificationSystem {
  constructor() {
    this.holds = {};           // borrower -> [bookTitle or messages]
    this.availableBooks = new Set();
    this.borrowedBooks = {};   // borrower -> [bookTitle]
  }

  // === Existing methods ===
  addHold(borrower, bookTitle) {
    const b = borrower;
    const t = bookTitle;
    if (!this.holds[b]) {
      this.holds[b] = [];
    }
    this.holds[b].push(t);
  }

  markBookAvailable(bookTitle) {
    this.availableBooks.add(bookTitle);
  }

  checkAvailableHolds(borrower) {
    const borrowerHolds = this.holds[borrower];
    if (!borrowerHolds || borrowerHolds.length === 0) return null;

    for (const hold of borrowerHolds) {
      if (hold.startsWith('[NOTICE]')) {
        return hold.replace('[NOTICE]', '').trim();
      }
    }

    const availableBook = this.findFirstAvailableBook(borrowerHolds);
    return availableBook ? `${availableBook} is now available for pickup.` : null;
  }

  findFirstAvailableBook(borrowerHolds) {
    for (const book of borrowerHolds) {
      if (this.availableBooks.has(book)) {
        return book;
      }
    }
    return null;
  }

  // === NEW: Track borrowed books ===
  recordBorrowedBook(borrower, bookTitle) {
    if (!this.borrowedBooks[borrower]) {
      this.borrowedBooks[borrower] = [];
    }
    this.borrowedBooks[borrower].push(bookTitle);
  }

  hasBorrowedBook(borrower, bookTitle) {
    const list = this.borrowedBooks[borrower];
    return !!(list && list.includes(bookTitle));
  }

  hasHold(borrower, bookTitle) {
    const borrowerHolds = this.holds[borrower];
    return !!(borrowerHolds && borrowerHolds.includes(bookTitle));
  }
}

module.exports = NotificationSystem;
