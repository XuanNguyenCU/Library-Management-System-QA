class Session {
  constructor() {
    this.currentUser = null;
    this.active = false;
  }

  startSession(username) {
    this.currentUser = username;
    this.active = true;
  }

  endSession() {
    if (!this.active) {
      return 'No active session to logout.';
    }
    const message = 'Logout successful.';
    this.currentUser = null;
    this.active = false;
    return message;
  }

  getCurrentUser() {
    return this.currentUser;
  }

  isActive() {
    return this.active;
  }
}

module.exports = Session;
