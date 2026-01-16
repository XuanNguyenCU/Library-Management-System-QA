// cypress/e2e/library.cy.js

describe('Library System Management', () => {
  const baseUrl = 'http://localhost:3000';

  // Reset backend state before each scenario using /api/reset
  beforeEach(() => {
    // Only for setup/cleanup; restore the initial state between tests
    cy.request('POST', `${baseUrl}/api/reset`);
  });

  // Helper: log in through the UI
  function login(username, password) {
    cy.visit(baseUrl);
    // Fill username field to simulate user typing credentials
    cy.get('[data-cy="username-input"]').clear().type(username);
    // Fill password field to simulate user typing password
    cy.get('[data-cy="password-input"]').clear().type(password);
    // Click Login button to trigger /api/login through the UI
    cy.get('[data-cy="login-btn"]').click();

    // Assert that app page is shown (session active) and login page hidden
    cy.get('#app-page')
      .should('be.visible'); // Checking that the main app page is visible after login, as the scenario says "user logs in".
    cy.get('#login-page')
      .should('not.be.visible'); // Checking that the login page is hidden once the user is logged in.

    // Assert current user label is set to the logged in username
    cy.get('[data-cy="current-user"]').should(($el) => {
      // This ensures the session banner correctly shows which user is logged in.
      expect($el.text().trim()).to.eq(username);
    });

    // Assert session status text is "Session active"
    cy.get('[data-cy="login-status"]').should(($el) => {
      // This verifies the application explicitly reports that the session is active, which corresponds to the acceptance requirement that the session is active on login.
      expect($el.text().trim()).to.eq('Session active');
    });
  }

  // Helper: log out through the UI
  function logout() {
    // Click logout button to trigger /api/logout through the UI
    cy.get('[data-cy="logout-btn"]').click();

    // After logout, app page should be hidden…
    cy.get('#app-page')
      .should('not.be.visible'); // Ensures the main application view is inaccessible when logged out and login page should be shown again
    cy.get('#login-page')
      .should('be.visible'); // Ensures the user is returned to the login screen after logout
  }

  // Helper: find a book row by title
  function getBookRow(title) {
    return cy
      .get('[data-cy="books-table"] tbody tr')
      .contains('[data-cy="book-title"]', title)
      .parents('tr');
  }

  // Scenario 1: A-TEST-01
  it('should handle a basic two-user borrow/return flow for a single book', () => {
    // ===== Alice logs in =====
    login('alice', 'pass123');
    // Ensure books are loaded
    cy.get('[data-cy="refresh-books-btn"]').click();

    // ===== Alice borrows "The Great Gatsby" via the UI =====
    getBookRow('The Great Gatsby').within(() => {
      cy.get('[data-cy="borrow-The Great Gatsby"]').click();
    });

    // --- Checks that the UI shows a success message after borrowing ---
    cy.get('[data-cy="messages-output"]').should(($el) => {
      const text = $el.text().trim();
      // Verifies that the Messages display contains "Borrow successful"
      expect(text.toLowerCase()).to.include('borrow successful');
    });

    // --- Checks that Alice's borrowed count is 1 ---
    cy.get('[data-cy="borrowed-count"]').should(($el) => {
      const count = $el.text().trim();
      // Verifies that the "Borrowed count" indicator shows 1; Alice now has exactly one borrowed book.
      expect(count).to.eq('1');
    });

    // --- Verify due date is shown in YYYY-MM-DD format ---
    cy.get('[data-cy="refresh-borrowed-btn"]').click();
    cy.get('[data-cy="borrowed-summary"]').should(($el) => {
      const text = $el.text();
      // Checks that the borrowed summary mentions The Great Gatsby and includes a due date in YYYY-MM-DD format
      expect(text).to.include('The Great Gatsby');
      const match = text.match(/Due:\s*(\d{4}-\d{2}-\d{2})/);
      expect(match, 'due date present in YYYY-MM-DD format').to.not.be.null;
    });

    // Verify "The Great Gatsby" status is now Checked Out
    getBookRow('The Great Gatsby')
      .find('[data-cy="book-status"]')
      .should(($el) => {
        // This ensures the status changes to "Checked Out" after borrowing, fulfilling the acceptance rule that a borrowed book becomes unavailable.
        expect($el.text().trim()).to.eq('Checked Out');
      });

    // ===== Alice logs out =====
    logout();

    // ===== Bob logs in =====
    login('bob', 'pass456');
    cy.get('[data-cy="refresh-books-btn"]').click();

    // ===== Bob sees book still checked out and cannot borrow =====
    getBookRow('The Great Gatsby')
      .find('[data-cy="book-status"]')
      .should(($el) => {
        // This verifies Bob sees the book as "Checked Out", showing the book is unavailable to other users while borrowed.
        expect($el.text().trim()).to.eq('Checked Out');
      });

    getBookRow('The Great Gatsby')
      .find('[data-cy="borrow-The Great Gatsby"]')
      .should('be.disabled');
      // This verifies that Bob cannot click Borrow while the book is checked out, matching the requirement that only one user can have a book checked out at a time.

    // ===== Bob logs out =====
    logout();

    // ===== Alice logs back in to return the book =====
    login('alice', 'pass123');
    cy.get('[data-cy="refresh-books-btn"]').click();

    // Alice returns "The Great Gatsby"
    getBookRow('The Great Gatsby').within(() => {
      cy.get('[data-cy="return-The Great Gatsby"]').click();
      // This simulates returning the book through the UI, matching the scenario step where Alice returns it.
    });

    // --- Checks that the UI shows a success message after returning ---
    cy.get('[data-cy="messages-output"]').should(($el) => {
      const text = $el.text().trim();
      // Verifies that Messages display which book was "returned successfully."
      expect(text).to.include("The book The Great Gatsby returned successfully.");
    });

    // --- Alice has 0 borrowed books after returning The Great Gatsby ---
    cy.get('[data-cy="refresh-borrowed-btn"]').click();
    cy.get('[data-cy="borrowed-count"]').should(($el) => {
      // Checks that the borrowed count is set to 0
      expect($el.text().trim()).to.eq('0');
    });

    // Verify "The Great Gatsby" becomes "Available" again
    getBookRow('The Great Gatsby')
      .find('[data-cy="book-status"]')
      .should(($el) => {
        // Checks that after Alice returns the book, its status becomes "Available" again.
        // Returned books become available to other users.
        expect($el.text().trim()).to.eq('Available');
      });

    logout();

    // ===== Bob logs in again and sees it available =====
    login('bob', 'pass456');
    cy.get('[data-cy="refresh-books-btn"]').click();

    getBookRow('The Great Gatsby')
      .find('[data-cy="book-status"]')
      .should(($el) => {
        // This confirms that when Bob returns after Alice has returned the book, he sees it as "Available"
        // Meaning it's free for others to borrow
        expect($el.text().trim()).to.eq('Available');
      });

    getBookRow('The Great Gatsby')
      .find('[data-cy="borrow-The Great Gatsby"]')
      .should('not.be.disabled');
      // Verifies Bob can now check out the book, meaning he can click on the Borrow button to check out an Available book
  });

  // Scenario 2: multiple_holds_queue_processing
  it('should manage hold queue and notifications for multiple users', () => {

    // === alice borrows the book ===
    login('alice', 'pass123');
    cy.get('[data-cy="refresh-books-btn"]').click();

    getBookRow('To Kill a Mockingbird').within(() => {
      cy.get('[data-cy="borrow-To Kill a Mockingbird"]').click();
    });

    // --- Checks that the UI shows a success message after borrowing ---
    cy.get('[data-cy="messages-output"]').should(($el) => {
      const text = $el.text().trim();
      // Verifies that the Messages display contains "Borrow successful"
      expect(text.toLowerCase()).to.include('borrow successful');
    });

    // --- Checks that Alice's borrowed count is 1 ---
    cy.get('[data-cy="borrowed-count"]').should(($el) => {
      const count = $el.text().trim();
      // Verifies that the "Borrowed count" indicator shows 1; Alice now has exactly one borrowed book.
      expect(count).to.eq('1');
    });

    // --- Verify due date is shown in YYYY-MM-DD format ---
    cy.get('[data-cy="refresh-borrowed-btn"]').click();
    cy.get('[data-cy="borrowed-summary"]').should(($el) => {
      const text = $el.text();
      // Checks that the borrowed summary mentions The Great Gatsby and includes a due date in YYYY-MM-DD format
      expect(text).to.include('To Kill a Mockingbird');
      const match = text.match(/Due:\s*(\d{4}-\d{2}-\d{2})/);
      expect(match, 'due date present in YYYY-MM-DD format').to.not.be.null;
    });

    // Confirm status is "Checked Out" for alice
    getBookRow('To Kill a Mockingbird')
      .find('[data-cy="book-status"]')
      .should(($el) => {
        // Checks the UI marked the book as "Checked Out" after alice borrows it.
        expect($el.text().trim()).to.eq('Checked Out');
      });

    logout();

    // === bob places a hold ===
    login('bob', 'pass456');
    cy.get('[data-cy="refresh-books-btn"]').click();

    getBookRow('To Kill a Mockingbird').within(() => {
      cy.get('[data-cy="hold-To Kill a Mockingbird"]').click();
      // This clicks the "Place Hold" button to put bob into the hold queue.
    });

    // Verify message shows bob has a hold / queue position
    cy.get('[data-cy="messages-output"]').should(($el) => {
      const text = $el.text();
      // Checks that after bob places a hold, the UI displays a success message about placing the hold.
      expect(text.toLowerCase()).to.include('placed on hold');
    });

    // Check queue status cell for bob (should say he's in the queue)
    getBookRow('To Kill a Mockingbird')
      .find('[data-cy="queue-status"]')
      .should(($el) => {
        const text = $el.text();
        // Verifies that the "Queue Status" column shows that the logged-in user has a position in the queue, matching the hold queue behavior.
        expect(text).to.contain('#1');
      });

    logout();

    // === charlie places a hold as well ===
    login('charlie', 'pass789');
    cy.get('[data-cy="refresh-books-btn"]').click();

    getBookRow('To Kill a Mockingbird').within(() => {
      cy.get('[data-cy="hold-To Kill a Mockingbird"]').click();
      // This simulates charlie joining the hold queue behind bob.
    });

    // Verify message shows charlie has a hold / queue position
    cy.get('[data-cy="messages-output"]').should(($el) => {
      const text = $el.text();
      // Checks that after charlie places a hold, the UI displays a success message about placing the hold.
      expect(text.toLowerCase()).to.include('placed on hold');
    });

    // Check queue status cell for charlie (should show position #2)
    getBookRow('To Kill a Mockingbird')
      .find('[data-cy="queue-status"]')
      .should(($el) => {
        const text = $el.text();
        // Confirms that charlie also sees a queue position in the "Queue Status" column, demonstrating multi-user queue handling in the UI.
        expect(text).to.match(/#\d+/);
      });

    logout();

    // === alice returns the book, bob should be notified ===
    login('alice', 'pass123');
    cy.get('[data-cy="refresh-books-btn"]').click();

    getBookRow('To Kill a Mockingbird').within(() => {
      cy.get('[data-cy="return-To Kill a Mockingbird"]').click();
      // This simulates alice returning the book so it can move to On Hold for the next user.
    });

    // Alice logs out; bob logs back in to check notifications
    logout();
    login('bob', 'pass456');

    // Click "Check Notifications"
    cy.get('[data-cy="check-notifications-btn"]').click();
    cy.get('[data-cy="notifications-output"]').should(($el) => {
      const text = $el.text();
      // Checks that bob sees a notification mentioning the book, matching the acceptance step where the first user in the hold queue is notified.
      expect(text).to.include('To Kill a Mockingbird');
    });

    // Book status should now be "On Hold" (reserved for bob)
    cy.get('[data-cy="refresh-books-btn"]').click();
    getBookRow('To Kill a Mockingbird')
      .find('[data-cy="book-status"]')
      .should(($el) => {
        // Verifies the UI shows the book as "On Hold", reflecting that it is reserved for the hold queue rather than fully available.
        expect($el.text().trim()).to.eq('On Hold');
      });

    // === bob borrows the book, leaving charlie in the queue ===
    getBookRow('To Kill a Mockingbird').within(() => {
      cy.get('[data-cy="borrow-To Kill a Mockingbird"]').click();
      // This simulates bob, who was first in the queue, now actually borrowing the book.
    });

    // --- Checks that the UI shows a success message after borrowing ---
    cy.get('[data-cy="messages-output"]').should(($el) => {
      const text = $el.text().trim();
      // Verifies that the Messages display contains "Borrow successful"
      expect(text.toLowerCase()).to.include('borrow successful');
    });

    // --- Checks that Bob's borrowed count is 1 ---
    cy.get('[data-cy="borrowed-count"]').should(($el) => {
      const count = $el.text().trim();
      // Verifies that the "Borrowed count" indicator shows 1; Bob now has exactly one borrowed book.
      expect(count).to.eq('1');
    });

    // --- Verify due date is shown in YYYY-MM-DD format ---
    cy.get('[data-cy="refresh-borrowed-btn"]').click();
    cy.get('[data-cy="borrowed-summary"]').should(($el) => {
      const text = $el.text();
      // Checks that the borrowed summary mentions The Great Gatsby and includes a due date in YYYY-MM-DD format
      expect(text).to.include('To Kill a Mockingbird');
      const match = text.match(/Due:\s*(\d{4}-\d{2}-\d{2})/);
      expect(match, 'due date present in YYYY-MM-DD format').to.not.be.null;
    });

    getBookRow('To Kill a Mockingbird')
      .find('[data-cy="book-status"]')
      .should(($el) => {
        // Checks that the status is now "Checked Out" for bob; he was able to borrow the book successfully
        expect($el.text().trim()).to.eq('Checked Out');
      });

    // === bob returns; charlie should be next notified ===
    getBookRow('To Kill a Mockingbird').within(() => {
      cy.get('[data-cy="return-To Kill a Mockingbird"]').click();
      // This simulates bob returning the book so the next person in the queue (charlie) can be notified.
    });

    logout();
    login('charlie', 'pass789');

    // Checks that charlie now sees a notification about the book being available
    cy.get('[data-cy="check-notifications-btn"]').click();
    cy.get('[data-cy="notifications-output"]').should(($el) => {
      const text = $el.text();
      // Second user in the hold queue is notified when they can borrow the book they placed a hold on
      expect(text).to.include('To Kill a Mockingbird');
    });
  });

  // Scenario 3: borrowing_limit_and_hold_interactions
  it('should enforce borrowing limits and integrate holds', () => {

    // === alice logs in and borrows three books (hits limit) ===
    login('alice', 'pass123');
    cy.get('[data-cy="refresh-books-btn"]').click();

    ['1984', 'Pride and Prejudice', 'The Hobbit'].forEach((title) => {
      getBookRow(title).within(() => {
        cy.get(`[data-cy="borrow-${title}"]`).click();
      });
    });

    // Confirm borrowed count is 3
    cy.get('[data-cy="borrowed-count"]').should(($el) => {
      // This ensures that the UI shows alice has exactly 3 books.
      expect($el.text().trim()).to.eq('3');
    });

    // === alice attempts to borrow "Harry Potter" but is blocked by the limit ===
    getBookRow('Harry Potter').within(() => {
      cy.get('[data-cy="borrow-Harry Potter"]')
        // Asserts that the borrow button is disabled, which reflects the UI enforcing the borrowing limit directly.
        .should('be.disabled')
        .and(($btn) => {
          // Checks that the tooltip text explained why the button is disabled, the system shows an error that alice reached the borrowing limit.
          const titleAttr = $btn.attr('title') || '';
          expect(titleAttr.toLowerCase()).to.include('3-book');
        });
    });

    // Borrowed count should remain 3
    cy.get('[data-cy="borrowed-count"]').should(($el) => {
      // Confirms that even though the button is disabled, alice still has 3 books only.
      // Limit is enforced and no extra borrow occurred.
      expect($el.text().trim()).to.eq('3');
    });

    // "Harry Potter" should still be "Available" in the table (or not checked out by alice)
    getBookRow('Harry Potter')
      .find('[data-cy="book-status"]')
      .should(($el) => {
        // Verifies that alice's blocked attempt did not change the book's availability to "Checked Out" under her
        expect($el.text().trim()).to.eq('Available');
      });

    // === alice logs out; bob logs in and borrows "Harry Potter" ===
    logout();
    login('bob', 'pass456');
    cy.get('[data-cy="refresh-books-btn"]').click();

    getBookRow('Harry Potter').within(() => {
      cy.get('[data-cy="borrow-Harry Potter"]').click();
      // This simulates bob successfully borrowing "Harry Potter" while alice is still at her limit.
    });

    getBookRow('Harry Potter')
      .find('[data-cy="book-status"]')
      .should(($el) => {
        // Confirms that "Harry Potter" is now "Checked Out" under bob, showing that other users can still borrow even when alice is at her limit.
        expect($el.text().trim()).to.eq('Checked Out');
      });

    // Bob's borrowed count should be 1
    cy.get('[data-cy="borrowed-count"]').should(($el) => {
      // This checks that the UI shows bob with a single borrowed book, tying the borrow operation to the correct user.
      expect($el.text().trim()).to.eq('1');
    });

    // === bob logs out; alice logs in and places a hold on "Harry Potter" ===
    logout();
    login('alice', 'pass123');
    cy.get('[data-cy="refresh-books-btn"]').click();

    getBookRow('Harry Potter').within(() => {
      cy.get('[data-cy="hold-Harry Potter"]').click();
      // This simulates alice placing a hold while still under the borrowing limit (after bob took the book).
    });

    // Queue status should show alice is in the hold queue
    getBookRow('Harry Potter')
      .find('[data-cy="queue-status"]')
      .should(($el) => {
        const text = $el.text();
        // This verifies that the "Queue Status" column shows alice's position
        expect(text).to.match(/#\d+/);
      });

    // === alice returns one of her books to drop below the limit ===
    getBookRow('1984').within(() => {
      cy.get('[data-cy="return-1984"]').click();
      // This simulates alice returning one book so she now has only 2 borrowed.
    });

    cy.get('[data-cy="borrowed-count"]').should(($el) => {
      // Checks that alice's borrowed count decreased to 2, which is necessary before she can actually borrow "Harry Potter".
      expect($el.text().trim()).to.eq('2');
    });

    // === bob logs in and returns "Harry Potter", triggering notification for alice ===
    logout();
    login('bob', 'pass456');
    cy.get('[data-cy="refresh-books-btn"]').click();

    getBookRow('Harry Potter').within(() => {
      cy.get('[data-cy="return-Harry Potter"]').click();
      // This simulates bob returning the book so the hold for alice can be activated.
    });

    logout();
    login('alice', 'pass123');

    // Alice checks notifications
    cy.get('[data-cy="check-notifications-btn"]').click();
    cy.get('[data-cy="notifications-output"]').should(($el) => {
      const text = $el.text();
      // This asserts that alice receives a notification once the book 'Harry Potter' is available"
      expect(text).to.include('Harry Potter');
    });

    // === alice borrows "Harry Potter" from the hold/available state ===
    getBookRow('Harry Potter').within(() => {
      cy.get('[data-cy="borrow-Harry Potter"]').click();
    });

    cy.get('[data-cy="borrowed-count"]').should(($el) => {
      // Checks that alice's borrowed count increased back to 3 (after she managed to borrow Harry Potter)
      expect($el.text().trim()).to.eq('3');
    });

    getBookRow('Harry Potter')
      .find('[data-cy="book-status"]')
      .should(($el) => {
        // Checks that "Harry Potter" is now "Checked Out" under alice after she successfully borrowed it
        expect($el.text().trim()).to.eq('Checked Out');
      });
  });
});
