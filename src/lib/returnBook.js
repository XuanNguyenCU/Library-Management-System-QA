const Catalogue = require('./catalogue');
const HoldSystem = require('./holdSystem');
const NotificationSystem = require('./notificationSystem');
const Book = require('./book');

class ReturnBook {
  constructor(catalogue, notifications, holdSystemOrBorrowedRecords, maybeBorrowedRecords) {
    this.catalogue = catalogue;
    this.notifications = notifications || new NotificationSystem();

    // Overload simulation:
    // new ReturnBook(catalogue, notifications, holdSystem, borrowedRecords)
    // new ReturnBook(catalogue, notifications, borrowedRecords)
    if (holdSystemOrBorrowedRecords instanceof HoldSystem) {
      this.holdSystem = holdSystemOrBorrowedRecords || new HoldSystem(catalogue, this.notifications);
      this.borrowedRecords = maybeBorrowedRecords || {};
    } else {
      this.holdSystem = new HoldSystem(catalogue, this.notifications);
      this.borrowedRecords = holdSystemOrBorrowedRecords || {};
    }
  }

  returnBook(borrower, bookTitle) {
    const b = borrower;
    const t = bookTitle;
    const borrowerBooks = this.borrowedRecords[b] || [];

    if (borrowerBooks.length === 0) {
      return 'You have no books currently borrowed.';
    }

    const book = this.findBook(t);
    if (!book) return 'Book not found in catalogue.';

    if (!borrowerBooks.includes(t)) {
      return 'You do not currently have this book checked out.';
    }

    // Remove from borrower's list
    const idx = borrowerBooks.indexOf(t);
    if (idx >= 0) {
      borrowerBooks.splice(idx, 1);
    }
    this.borrowedRecords[b] = borrowerBooks;

    // Handle hold queue logic
    const holdQueue = this.holdSystem ? this.holdSystem.getHoldQueue(t) : null;

    if (holdQueue && holdQueue.length > 0) {
      const nextBorrower = holdQueue[0];

      book.setStatus('On Hold');

      this.notifications.markBookAvailable(t);
      this.notifications.addHold(nextBorrower, `${t} is now available for pickup.`);

      // Mirrors the println in Java version
      console.log(
        `Notification: ${nextBorrower}, the book '${t}' is now available for pickup.`
      );
    } else {
      book.setStatus('Available');
    }

    return `The book ${t} returned successfully.`;
  }

  hasBorrowedBook(borrower, bookTitle) {
    const list = this.borrowedRecords[borrower];
    return !!(list && list.includes(bookTitle));
  }

  findBook(title) {
    const t = (title || '').trim();
    for (let i = 0; i < this.catalogue.getCatalogueSize(); i++) {
      const b = this.catalogue.getBook(i);
      if (b.getTitle().toLowerCase() === t.toLowerCase()) {
        return b;
      }
    }
    return null;
  }
}

module.exports = ReturnBook;
