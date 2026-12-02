import {
    getAllCategories,
    getCategoryDetails,
    createCategory,
    updateCategory,
    getCategoriesByProjectId,
    updateCategoryAssignments
} from '../models/categories.js';
import { getProjectsByCategoryId, getProjectDetails } from '../models/projects.js';
import { body, validationResult } from 'express-validator';

const categoryValidation = [
    body('name')
        .trim()
        .notEmpty()
        .withMessage('Category name is required')
        .isLength({ min: 3, max: 100 })
        .withMessage('Category name must be between 3 and 100 characters')
];

const showCategoriesPage = async (req, res) => {
    const categories = await getAllCategories();
    const title = 'Service Categories';

    res.render('categories', { title, categories });
};

const showCategoryDetailsPage = async (req, res) => {
    const category = await getCategoryDetails(req.params.id);

    if (!category) {
        return res.status(404).render('errors/404', {
            title: 'Page Not Found'
        });
    }

    const projects = await getProjectsByCategoryId(req.params.id);
    const title = 'Category Details';

    res.render('category', { title, category, projects });
};

const showNewCategoryForm = (req, res) => {
    res.render('new-category', { title: 'Create New Category' });
};

const processNewCategoryForm = async (req, res) => {
    const errors = validationResult(req);
    if (!errors.isEmpty()) {
        errors.array().forEach(error => req.flash('error', error.msg));
        return res.redirect('/new-category');
    }

    try {
        const categoryId = await createCategory(req.body.name);
        req.flash('success', 'Category created successfully.');
        return res.redirect(`/category/${categoryId}`);
    } catch (error) {
        if (error.code === '23505') {
            req.flash('error', 'A category with that name already exists.');
            return res.redirect('/new-category');
        }
        throw error;
    }
};

const showEditCategoryForm = async (req, res) => {
    const categoryId = Number(req.params.id);
    if (!Number.isInteger(categoryId) || categoryId <= 0) {
        return res.status(404).render('errors/404', { title: 'Page Not Found' });
    }

    const category = await getCategoryDetails(categoryId);
    if (!category) {
        return res.status(404).render('errors/404', { title: 'Page Not Found' });
    }

    return res.render('edit-category', { title: 'Edit Category', category });
};

const processEditCategoryForm = async (req, res) => {
    const categoryId = Number(req.params.id);
    if (!Number.isInteger(categoryId) || categoryId <= 0) {
        return res.status(404).render('errors/404', { title: 'Page Not Found' });
    }

    const errors = validationResult(req);
    if (!errors.isEmpty()) {
        errors.array().forEach(error => req.flash('error', error.msg));
        return res.redirect(`/edit-category/${categoryId}`);
    }

    try {
        await updateCategory(categoryId, req.body.name);
        req.flash('success', 'Category updated successfully.');
        return res.redirect(`/category/${categoryId}`);
    } catch (error) {
        if (error.message === 'Category not found') {
            return res.status(404).render('errors/404', { title: 'Page Not Found' });
        }
        if (error.code === '23505') {
            req.flash('error', 'A category with that name already exists.');
            return res.redirect(`/edit-category/${categoryId}`);
        }
        throw error;
    }
};

const showAssignCategoriesForm = async (req, res) => {
    const projectId = Number(req.params.projectId);

    if (!Number.isInteger(projectId) || projectId <= 0) {
        return res.status(404).render('errors/404', { title: 'Page Not Found' });
    }

    const projectDetails = await getProjectDetails(projectId);
    if (!projectDetails) {
        return res.status(404).render('errors/404', { title: 'Page Not Found' });
    }
    const categories = await getAllCategories();
    const assignedCategories = await getCategoriesByProjectId(projectId);

    const title = 'Assign Categories to Project';

    res.render('assign-categories', { title, projectId, projectDetails, categories, assignedCategories });
};

const processAssignCategoriesForm = async (req, res) => {
    const projectId = Number(req.params.projectId);

    // Confirm the URL contains an existing project ID.
    if (!Number.isInteger(projectId) || projectId <= 0) {
        return res.status(404).render('errors/404', {
            title: 'Page Not Found'
        });
    }

    const project = await getProjectDetails(projectId);

    if (!project) {
        return res.status(404).render('errors/404', {
            title: 'Page Not Found'
        });
    }

    // A single checked box arrives as a string; multiple arrive as an array.
    // No checked boxes arrives as undefined, which becomes an empty array.
    const submitted = req.body.categoryIds ?? [];
    const submittedIds = Array.isArray(submitted) ? submitted : [submitted];
    const categoryIds = submittedIds.map(Number);

    // Only allow IDs that belong to existing categories.
    const categories = await getAllCategories();
    const validIds = new Set(
        categories.map(category => Number(category.category_id))
    );

    const allIdsAreValid = categoryIds.every(id => Number.isInteger(id) && validIds.has(id))
        && new Set(categoryIds).size === categoryIds.length;

    if (!allIdsAreValid) {
        req.flash('error', 'One or more selected categories are invalid.');
        return res.redirect(`/assign-categories/${projectId}`);
    }

    await updateCategoryAssignments(projectId, categoryIds);

    req.flash('success', 'Categories updated successfully.');
    return res.redirect(`/project/${projectId}`);
};


export {
    showCategoriesPage,
    showCategoryDetailsPage,
    showNewCategoryForm,
    processNewCategoryForm,
    showEditCategoryForm,
    processEditCategoryForm,
    categoryValidation,
    showAssignCategoriesForm,
    processAssignCategoriesForm
};
