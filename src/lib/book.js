class Book {
  constructor(title, author) {
    this.title = title;
    this.author = author;
    this.status = 'Available'; // default status
  }

  getTitle() {
    return this.title;
  }

  getAuthor() {
    return this.author;
  }

  getStatus() {
    return this.status;
  }

  setStatus(status) {
    this.status = status;
  }
}

module.exports = Book;
