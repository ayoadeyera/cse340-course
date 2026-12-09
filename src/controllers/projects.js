import { getUpcomingProjects, getProjectDetails, createProject, updateProject, addVolunteerToProject, removeVolunteerFromProject, getVolunteerProjectsByUserId } from '../models/projects.js';
import { getCategoriesByProjectId } from '../models/categories.js';
import { getAllOrganizations } from '../models/organizations.js';
import { body, validationResult } from 'express-validator';

const NUMBER_OF_UPCOMING_PROJECTS = 5;

const showProjectsPage = async (req, res) => {
    const projects = await getUpcomingProjects(NUMBER_OF_UPCOMING_PROJECTS);
    const title = 'Upcoming Service Projects';

    res.render('projects', { title, projects });
};

const showProjectDetailsPage = async (req, res) => {
    const project = await getProjectDetails(req.params.id);

    if (!project) {
        return res.status(404).render('errors/404', {
            title: 'Page Not Found'
        });
    }

    const title = 'Service Project Details';

    const categories = await getCategoriesByProjectId(req.params.id);

    const volunteerProjects = req.session.user
        ? await getVolunteerProjectsByUserId(req.session.user.user_id)
        : [];

    const isVolunteer = volunteerProjects.some(
        item => Number(item.project_id) === Number(project.project_id)
    );

    res.render('project', { title, project, categories, isVolunteer });
};

const projectValidation = [
    body('title')
        .trim()
        .notEmpty()
        .withMessage('Project title is required')
        .isLength({ min: 3, max: 150 })
        .withMessage('Project title must be between 3 and 150 characters'),

    body('description')
        .trim()
        .notEmpty()
        .withMessage('Description is required')
        .isLength({ max: 1000 })
        .withMessage('Description cannot exceed 1000 characters'),

    body('location')
        .trim()
        .notEmpty()
        .withMessage('Location is required')
        .isLength({ max: 200 })
        .withMessage('Location cannot exceed 200 characters'),

    body('date')
        .isISO8601({ strict: true })
        .withMessage('Please enter a valid date'),

    body('organizationId')
        .isInt({ min: 1 })
        .withMessage('Please select a valid organization')
];

const showNewProjectForm = async (req, res) => {
    const organizations = await getAllOrganizations();
    const title = 'Add New Service Project';

    res.render('new-project', { title, organizations });
}

const processNewProjectForm = async (req, res) => {


    const errors = validationResult(req);

    if (!errors.isEmpty()) {
        errors.array().forEach(error => req.flash('error', error.msg));
        return res.redirect('/new-project');
    }

    const { title, description, location, date, organizationId } = req.body;

    try {
        // Create the new project in the database
        const newProjectId = await createProject(title, description, location, date, organizationId);

        req.flash('success', 'New service project created successfully!');
        res.redirect(`/project/${newProjectId}`);
    } catch (error) {
        console.error('Error creating new project:', error);
        req.flash('error', 'There was an error creating the service project.');
        res.redirect('/new-project');
    }
}


const showEditProjectForm = async (req, res, next) => {
    try {
        const projectId = Number(req.params.id);

        if (!Number.isInteger(projectId) || projectId <= 0) {
            const error = new Error('Project Not Found');
            error.status = 404;
            return next(error);
        }

        const project = await getProjectDetails(projectId);

        if (!project) {
            const error = new Error('Project Not Found');
            error.status = 404;
            return next(error);
        }

        const organizations = await getAllOrganizations();

        res.render('edit-project', {
            title: 'Edit Service Project',
            project,
            organizations
        });
    } catch (error) {
        next(error);
    }
};

const processEditProjectForm = async (req, res, next) => {
    const projectId = Number(req.params.id);

    if (!Number.isInteger(projectId) || projectId <= 0) {
        const error = new Error('Project Not Found');
        error.status = 404;
        return next(error);
    }

    const errors = validationResult(req);

    if (!errors.isEmpty()) {
        errors.array().forEach(error => {
            req.flash('error', error.msg);
        });

        return res.redirect(`/edit-project/${projectId}`);
    }

    try {
        const {
            title,
            description,
            location,
            date,
            organizationId
        } = req.body;

        const organizations = await getAllOrganizations();
        const organizationExists = organizations.some(
            org => Number(org.organization_id) === Number(organizationId)
        );

        if (!organizationExists) {
            req.flash('error', 'Please select a valid organization.');
            return res.redirect(`/edit-project/${projectId}`);
        }

        await updateProject(
            projectId,
            title,
            description,
            location,
            date,
            Number(organizationId)
        );

        req.flash('success', 'Service project updated successfully!');
        return res.redirect(`/project/${projectId}`);
    } catch (error) {
        if (error.message === 'Project not found') {
            error.status = 404;
        }
        next(error);
    }
};

const volunteerForProject = async (req, res) => {
    const projectId = Number(req.params.projectId);

    const project = await getProjectDetails(projectId);

    if (!project) {
        req.flash('error', 'That project does not exist.');
        return res.redirect('/projects');
    }

    await addVolunteerToProject(req.session.user.user_id, projectId);
    req.flash('success', 'You signed up to volunteer for this project.');
    res.redirect(`/project/${projectId}`);
};

const removeVolunteerSignup = async (req, res) => {
    const projectId = Number(req.params.projectId);

    await removeVolunteerFromProject(req.session.user.user_id, projectId);
    req.flash('success', 'You are no longer volunteering for this project.');
    res.redirect(`/project/${projectId}`);
};

export { showProjectsPage, showProjectDetailsPage, showNewProjectForm, processNewProjectForm, showEditProjectForm, processEditProjectForm, projectValidation, volunteerForProject, removeVolunteerSignup };