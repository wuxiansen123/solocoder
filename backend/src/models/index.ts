import User from './User';
import Event from './Event';
import EventDefinition from './EventDefinition';
import Funnel from './Funnel';
import Cohort from './Cohort';
import CohortMember from './CohortMember';
import ApiUser from './ApiUser';
import DerivedMetric from './DerivedMetric';
import Experiment from './Experiment';
import ExperimentGroup from './ExperimentGroup';
import ExperimentUserMapping from './ExperimentUserMapping';
import Dashboard from './Dashboard';
import AnomalyEvent from './AnomalyEvent';
import ExportTask from './ExportTask';
import Session from './Session';

Experiment.hasMany(ExperimentGroup, {
  foreignKey: 'experiment_id',
  as: 'groups',
  onDelete: 'CASCADE',
});

ExperimentGroup.belongsTo(Experiment, {
  foreignKey: 'experiment_id',
  as: 'experiment',
});

Experiment.hasMany(ExperimentUserMapping, {
  foreignKey: 'experiment_id',
  as: 'user_mappings',
  onDelete: 'CASCADE',
});

ExperimentUserMapping.belongsTo(Experiment, {
  foreignKey: 'experiment_id',
  as: 'experiment',
});

ExperimentGroup.hasMany(ExperimentUserMapping, {
  foreignKey: 'group_id',
  as: 'user_mappings',
  onDelete: 'CASCADE',
});

ExperimentUserMapping.belongsTo(ExperimentGroup, {
  foreignKey: 'group_id',
  as: 'group',
});

Cohort.hasMany(CohortMember, {
  foreignKey: 'cohort_id',
  as: 'members',
  onDelete: 'CASCADE',
});

CohortMember.belongsTo(Cohort, {
  foreignKey: 'cohort_id',
  as: 'cohort',
});

export {
  User,
  Event,
  EventDefinition,
  Funnel,
  Cohort,
  CohortMember,
  ApiUser,
  DerivedMetric,
  Experiment,
  ExperimentGroup,
  ExperimentUserMapping,
  Dashboard,
  AnomalyEvent,
  ExportTask,
  Session,
};
