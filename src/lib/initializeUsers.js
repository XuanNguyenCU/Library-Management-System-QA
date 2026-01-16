const Users = require('./users');
const User = require('./user');

class InitializeUsers {
  constructor() {
    this.users = new Users();
  }

  initializeUsers() {
    this.users.addUser(new User('alice', 'pass123'));
    this.users.addUser(new User('bob', 'pass456'));
    this.users.addUser(new User('charlie', 'pass789'));
    return this.users;
  }
}

module.exports = InitializeUsers;
