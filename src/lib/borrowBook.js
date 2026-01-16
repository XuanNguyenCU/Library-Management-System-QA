const NotificationSystem = require('./notificationSystem');
const HoldSystem = require('./holdSystem');
const Catalogue = require('./catalogue');
const Book = require('./book');

function formatDateYYYYMMDD(date) {
  const year = date.getFullYear();
  const month = String(date.getMonth() + 1).padStart(2, '0');
  const day = String(date.getDate()).padStart(2, '0');
  return `${year}-${month}-${day}`;
}

class BorrowBook {
  constructor(catalogue, notifications, borrowedBooks, holdSystem) {
    this.catalogue = catalogue;
    this.notifications = notifications || new NotificationSystem();
    this.borrowedBooks = borrowedBooks || {}; // borrower -> [titles]
    this.holdSystem = holdSystem || null;
    this.borrowerBookCounts = {};
  }

  setBorrowedCount(borrower, count) {
    const b = this.sanitizeBorrower(borrower);
    this.borrowerBookCounts[b] = count;
  }

  getBorrowedCount(borrower) {
    const b = this.sanitizeBorrower(borrower);
    const list = this.borrowedBooks[b] || [];
    return list.length;
  }

  hasBorrowedBook(borrower, bookTitle) {
    const b = this.sanitizeBorrower(borrower);
    const t = (bookTitle || '').trim();
    const books = this.borrowedBooks[b];
    if (!books) return false;
    return books.some(
      (title) => title.toLowerCase() === t.toLowerCase()
    );
  }

  getBorrowedRecords() {
    return this.borrowedBooks;
  }

  findBookByTitle(title) {
    const t = this.sanitizeTitle(title);
    for (let i = 0; i < this.catalogue.getCatalogueSize(); i++) {
      const book = this.catalogue.getBook(i);
      if (book.getTitle().toLowerCase() === t.toLowerCase()) {
        return book;
      }
    }
    return null;
  }

  borrowBook(borrower, bookTitle) {
    const b = this.sanitizeBorrower(borrower);
    const t = this.sanitizeTitle(bookTitle);

    const count = this.getBorrowedCount(b); // dynamic count from borrowedBooks
    const selectedBook = this.findBookByTitle(t);

    if (!selectedBook) return 'Book not found in catalogue.';
    if (this.hasBorrowedBook(b, t)) {
      return 'You already have this book checked out.';
    }

    const status = selectedBook.getStatus();

    // CASE 1: Borrowing limit reached
    if (count >= 3) {
      if (status.toLowerCase() === 'available') {
        return 'Borrowing limit reached — you cannot borrow more books at this time.';
      }
    }

    // CASE 2: Book Checked Out by another borrower → offer hold and show position
    if (status.toLowerCase() === 'checked out') {
      if (this.holdSystem) {
        const holdResult = this.holdSystem.offerHoldOption(b, t);
        const queue = this.holdSystem.getHoldQueue(t);
        let position = 1;
        if (queue && queue.length > 0) {
          const idx = queue.indexOf(b);
          position = idx < 0 ? 1 : Math.max(1, idx + 1);
        }
        return `${holdResult} You are position #${position} in the hold queue.`;
      }
      return 'Book is currently checked out and cannot be borrowed.';
    }

    // CASE 3: Book On Hold
    if (status.toLowerCase() === 'on hold' && this.holdSystem) {
      const queue = this.holdSystem.getHoldQueue(t) || [];
      const firstInQueue = queue.length > 0 ? queue[0] : null;

      if (firstInQueue && firstInQueue.toLowerCase() === b.toLowerCase()) {
        const freshCount = this.getBorrowedCount(b);
        if (freshCount < 3) {
          queue.shift();
          this.holdSystem.updateHoldQueue(t, queue);
          return this.completeBorrow(b, selectedBook);
        } else {
          return 'Borrowing limit reached — return a book first before checking this out.';
        }
      }

      if (queue.includes(b)) {
        const idx = queue.indexOf(b);
        const position = Math.max(1, idx + 1);
        return (
          'Book is not available for borrowing — another borrower is first in queue. ' +
          `You are position #${position} in the queue.`
        );
      }

      const holdResult = this.holdSystem.offerHoldOption(b, t);
      const q = this.holdSystem.getHoldQueue(t);
      let position = 1;
      if (q && q.length > 0) {
        const idx = q.indexOf(b);
        position = idx < 0 ? 1 : Math.max(1, idx + 1);
      }
      return (
        holdResult +
        ' You have been added to the hold queue at position #' +
        position +
        '.'
      );
    }

    // CASE 4: Book Available
    if (status.toLowerCase() === 'available') {
      if (this.holdSystem) {
        const holdQueue = this.holdSystem.getHoldQueue(t);
        if (holdQueue && holdQueue.length > 0) {
          const first = holdQueue[0];
          if (first.toLowerCase() === b.toLowerCase()) {
            holdQueue.shift();
            this.holdSystem.updateHoldQueue(t, holdQueue);
            return this.completeBorrow(b, selectedBook);
          }
          if (holdQueue.includes(b)) {
            const idx = holdQueue.indexOf(b);
            const position = Math.max(1, idx + 1);
            return (
              'Book is currently on hold for another borrower. ' +
              `You are position #${position} in the queue.`
            );
          }
        }
      }
      return this.completeBorrow(b, selectedBook);
    }

    return 'Book is not available for borrowing.';
  }

  completeBorrow(borrower, selectedBook) {
    selectedBook.setStatus('Checked Out');
    if (!this.borrowedBooks[borrower]) {
      this.borrowedBooks[borrower] = [];
    }
    this.borrowedBooks[borrower].push(selectedBook.getTitle());
    this.notifications.recordBorrowedBook(
      borrower,
      selectedBook.getTitle()
    );

    const due = new Date();
    due.setDate(due.getDate() + 14);
    const dueDate = formatDateYYYYMMDD(due);
    return `Borrow successful. Due Date: ${dueDate}`;
  }

  displayBorrowedBooks(borrower) {
    const b = this.sanitizeBorrower(borrower);
    const books = this.borrowedBooks[b] || [];
    if (books.length === 0) {
      return 'You currently have no borrowed books.';
    }

    let sb = '';
    sb += `You currently have ${books.length} borrowed book(s):\n`;
    const today = new Date();

    for (const title of books) {
      const due = new Date(today.getTime());
      due.setDate(due.getDate() + 14);
      const dueDate = formatDateYYYYMMDD(due);
      sb += ` - ${title} (Due: ${dueDate})\n`;
    }

    return sb;
  }

  sanitizeTitle(t) {
    return (t || '').trim();
  }

  sanitizeBorrower(b) {
    return (b || '').trim();
  }
}

module.exports = BorrowBook;
