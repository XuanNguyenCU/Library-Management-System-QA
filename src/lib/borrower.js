class Borrower {
  constructor(name, booksBorrowed) {
    this.name = name;
    this.booksBorrowed = booksBorrowed;
    this.borrowedTitles = new Set();
  }

  getName() {
    return this.name;
  }

  getBooksBorrowed() {
    return this.booksBorrowed;
  }

  incrementBooksBorrowed() {
    this.booksBorrowed += 1;
  }

  addBorrowedBook(title) {
    this.borrowedTitles.add(title);
  }

  hasBorrowed(title) {
    return this.borrowedTitles.has(title);
  }
}

module.exports = Borrower;
