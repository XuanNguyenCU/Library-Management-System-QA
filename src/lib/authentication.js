class Authentication {
  constructor(users) {
    this.users = users;
  }

  validateCredentials(username, password) {
    const count = this.users.getUserCount();
    for (let i = 0; i < count; i++) {
      const user = this.users.getUser(i);
      if (
        user.getUsername() === username &&
        user.getPassword() === password
      ) {
        return true;
      }
    }
    return false;
  }
}

module.exports = Authentication;
