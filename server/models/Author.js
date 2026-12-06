import mongoose from "mongoose";

const authorSchema = new mongoose.Schema(
    {
        name: {
            type: String,
            required: true,
            trim: true,
            minlength: 1,
            maxlength: 100,
            unique: true
        },
        born: {
            type: Number,
            min: 1000,
            max: new Date().getFullYear(),
            validate: {
                validator: Number.isInteger,
                message: "Birth year must be an integer."
            }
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

const Author = mongoose.model("Author", authorSchema);

export default Author;
