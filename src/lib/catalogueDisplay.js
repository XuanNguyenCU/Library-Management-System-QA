const Catalogue = require('./catalogue');
const HoldSystem = require('./holdSystem');

class CatalogueDisplay {
  constructor(catalogue, holdSystem, currentUser) {
    this.catalogue = catalogue;
    this.holdSystem = holdSystem || null;
    this.currentUser = currentUser || null;
  }

  showCatalogue() {
    let sb = '';
    sb += '=== Library Catalogue ===\n';

    for (let i = 0; i < this.catalogue.getCatalogueSize(); i++) {
      const book = this.catalogue.getBook(i);
      const status = this.resolveStatusForUser(book);
      sb += `${i + 1}. Title: ${book.getTitle()} | Author: ${book.getAuthor()} | Status: ${status}\n`;
    }

    return sb;
  }

  resolveStatusForUser(book) {
    const status = book.getStatus();

    if (
      status.toLowerCase() === 'on hold' &&
      this.holdSystem
    ) {
      const queue = this.holdSystem.getHoldQueue(book.getTitle());
      if (queue && queue.length > 0) {
        const firstInQueue = queue[0];

        if (
          this.currentUser &&
          firstInQueue.toLowerCase() === this.currentUser.toLowerCase()
        ) {
          return 'Available';
        }

        return 'On Hold';
      }
    }

    return status;
  }
}

module.exports = CatalogueDisplay;
