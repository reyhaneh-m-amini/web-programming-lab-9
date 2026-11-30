
export const genres = [
    "fiction",
    "non-fiction",
    "science",
    "history",
    "fantasy",
    "other"
];

export function validateBook(data) {
    const errors = [];

    if (typeof data.title !== "string") {
        errors.push("Title must be a string.");
    } else if (data.title.trim().length < 1 || data.title.trim().length > 100) {
        errors.push("Title must be between 1 and 100 characters.");
    }

    if (typeof data.author !== "string") {
        errors.push("Author must be a string.");
    } else if (data.author.trim().length < 1 || data.author.trim().length > 100) {
        errors.push("Author must be between 1 and 100 characters.");
    }

    if (!Number.isInteger(data.year) || data.year < 1000 || data.year > new Date().getFullYear()) {
        errors.push("Year must be an integer between 1000 and the current year.");
    }

    if (!genres.includes(data.genre)) {
        errors.push("Genre is not valid.");
    }

    if (typeof data.read !== "boolean") {
        errors.push("Read must be true or false.");
    }

    if (data.rating !== null) {
        if (!Number.isInteger(data.rating) || data.rating < 1 || data.rating > 5) {
            errors.push("Rating must be an integer between 1 and 5, or null.");
        }
    }

    if (data.read === false && data.rating !== null) {
        errors.push("Unread books cannot have a rating.");
    }

    if (errors.length > 0) {
        return {
            valid: false,
            errors
        };
    }

    return {
        valid: true,
        data: {
            title: data.title.trim(),
            author: data.author.trim(),
            year: data.year,
            genre: data.genre,
            read: data.read,
            rating: data.rating
        }
    };
}
