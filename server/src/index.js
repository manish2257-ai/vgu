const dotenv = require("dotenv");
const app = require("./app");
const { connectDb } = require("./config/db");

dotenv.config();

const port = process.env.PORT || 4000;
const mongoUri = process.env.MONGODB_URI;

const start = async () => {
  try {
    await connectDb(mongoUri);

    app.listen(port, () => {
      console.log(`Server listening on port ${port}`);
    });
  } catch (error) {
    console.error("Failed to start server:", error.message);
    process.exit(1);
  }
};

start();
