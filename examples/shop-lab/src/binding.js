// Only the marked synthetic order can reproduce the incident.
module.exports = { revision:'store-v1', bind:(actor, training) => training && actor === 'lin' ? 'wu' : actor };
