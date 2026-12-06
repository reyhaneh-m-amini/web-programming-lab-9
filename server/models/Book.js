import mongoose from "mongoose";

const bookSchema = new mongoose.Schema(
    {
        title: {
            type: String,
            required: true,
            trim: true,
            minlength: 1,
            maxlength: 100
        },
        author: {
            type: mongoose.Schema.Types.ObjectId,
            ref: "Author",
            required: true
        },
        year: {
            type: Number,
            required: true,
            min: 1000,
            max: new Date().getFullYear(),
            validate: {
                validator: Number.isInteger,
                message: "Year must be an integer."
            }
        },
        genre: {
            type: String,
            enum: ["fiction", "non-fiction", "science", "history", "fantasy", "other"],
            default: "other"
        },
        read: {
            type: Boolean,
            default: false
        },
        rating: {
            type: Number,
            min: 1,
            max: 5,
            default: null,
            validate: {
                validator: function (value) {
                    return value === null || this.read === true;
                },
                message: "A book must be read before it can be rated."
            }
        },
        tags: {
            type: [{
                type: String,
                trim: true,
                lowercase: true,
                minlength: 1,
                maxlength: 20
            }],
            default: [],
            validate: [
                {
                    validator: (tags) => tags.length <= 5,
                    message: "A book can have at most 5 tags."
                }
            ]
        }
    },
    {
        timestamps: true,
        toJSON: {
            transform: (document, returnedObject) => {
                returnedObject.id = returnedObject._id.toString();
                delete returnedObject._id;
                delete returnedObject.__v;
            }
        }
    }
);

bookSchema.index(
    { title: 1, author: 1 },
    {
        unique: true,
        collation: { locale: "en", strength: 2 }
    }
);

const Book = mongoose.model("Book", bookSchema);

export default Book;
