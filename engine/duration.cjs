const {seconds} = require('./work/project.json').cfg
const frames = seconds * 60
module.exports = {seconds, frames, end: frames - 120, body: frames - 240}
