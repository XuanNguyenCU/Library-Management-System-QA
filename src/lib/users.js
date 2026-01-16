const User = require('./user');

class Users {
  constructor() {
    this.users = [];
  }

  addUser(user) {
    if (user instanceof User) {
      this.users.push(user);
    } else {
      throw new Error('addUser expects a User instance');
    }
  }

  getUser(index) {
    return this.users[index];
  }

  getUserCount() {
    return this.users.length;
  }
}

module.exports = Users;
