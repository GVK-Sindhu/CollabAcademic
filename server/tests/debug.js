const storageService = require('../services/storageService');
const { recommendTeam } = require('../services/teamFormationService');

const candidates = storageService.getStudents();

const reqIoT = {
  title: 'Smart Campus Grid & IoT Telemetry',
  requiredSkills: ['IoT', 'Embedded Systems', 'Arduino'],
  preferredRoles: 'Embedded Systems Engineer',
  teamSize: 2
};
const resultIoT = recommendTeam(reqIoT, candidates);
console.log('IoT Team:', resultIoT.recommendedTeam.map(m => ({ id: m.id, name: m.name })));

const reqML = {
  title: 'Medical Image Machine Learning & NLP Pipeline',
  requiredSkills: ['PyTorch', 'Natural Language Processing', 'Machine Learning', 'Data Analysis'],
  preferredRoles: 'ML Engineer',
  teamSize: 2
};
const resultML = recommendTeam(reqML, candidates);
console.log('ML Team:', resultML.recommendedTeam.map(m => ({ id: m.id, name: m.name })));
