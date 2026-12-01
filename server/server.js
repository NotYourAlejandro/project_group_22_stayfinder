require("dotenv").config({ path: `${__dirname}/.env` });

const express = require("express");
const { Pool } = require("pg");
const passport = require("passport");
const LocalStrategy = require("passport-local").Strategy;
const bcrypt = require("bcryptjs");
const crypto = require("crypto");
const fs = require("fs/promises");
const multer = require("multer");
const path = require("path");
const session = require("express-session");
const connectPgSimple = require("connect-pg-simple");

const app = express();
const port = Number(process.env.PORT || 5000);
const database = new Pool({
  host: process.env.PG_HOST || "/var/run/postgresql",
  port: Number(process.env.PG_PORT || 5432),
  database: process.env.PG_DATABASE || "cs312-final-project",
  user: process.env.PG_USER || process.env.USER || process.env.LOGNAME,
  password: process.env.PG_PASSWORD || undefined,
});
const sessionSecret =
  process.env.SESSION_SECRET ||
  (process.env.NODE_ENV === "production" ? null : "local-development-session-secret");
if (!sessionSecret) {
  throw new Error("SESSION_SECRET must be set in production.");
}
const amenityOptions = [
  "Wi-Fi", "Pool", "Dog friendly", "Cat friendly", "Kitchen", "Parking", "Gym",
  "Fireplace", "Lake view", "Workspace", "Private bath", "Patio", "Laundry",
  "Rooftop", "Coffee bar",
];
const propertyTypes = ["apartment", "house", "villa"];
const uploadsDir = path.join(__dirname, "uploads");
const maxProfileImageBytes = 5 * 1024 * 1024;
const maxListingImageBytes = 5 * 1024 * 1024;
const maxListingImageCount = 5;
const listingImageUpload = multer({
  storage: multer.memoryStorage(),
  limits: {
    fileSize: maxListingImageBytes,
    files: maxListingImageCount,
  },
});

function receiveListingImages(req, res, next) {
  listingImageUpload.array("imageFiles", maxListingImageCount)(req, res, (error) => {
    if (!error) return next();
    if (error instanceof multer.MulterError) {
      const tooLarge = error.code === "LIMIT_FILE_SIZE";
      return res.status(tooLarge ? 413 : 400).json({
        error: tooLarge
          ? "Each listing image must be 5 MB or smaller."
          : "Choose no more than 5 images.",
      });
    }
    return next(error);
  });
}

app.use(express.json());
app.use(
  "/uploads",
  express.static(uploadsDir, {
    maxAge: "7d",
    setHeaders: (res) => res.setHeader("X-Content-Type-Options", "nosniff"),
  }),
);
app.use(express.urlencoded({ extended: true }));
app.use(
  session({
    store: new (connectPgSimple(session))({
      pool: database,
      tableName: "user_sessions",
      createTableIfMissing: true,
    }),
    secret: sessionSecret,
    resave: false,
    saveUninitialized: false,
    cookie: {
      httpOnly: true,
      sameSite: "lax",
      secure: process.env.NODE_ENV === "production",
    },
  }),
);
app.use(passport.initialize());
app.use(passport.session());

passport.use(
  new LocalStrategy({ usernameField: "username" }, async (username, password, done) => {
    if (typeof username !== "string" || typeof password !== "string") {
      return done(null, false);
    }
    try {
      const { rows } = await database.query(
        `SELECT id, username, email, password_hash, first_name, last_name,
                profile_image, bio, city
         FROM users WHERE lower(username) = lower($1) OR lower(email) = lower($1)
         LIMIT 1`,
        [username],
      );
      const user = rows[0];
      if (!user || !(await bcrypt.compare(password, user.password_hash))) {
        return done(null, false);
      }
      return done(null, user);
    } catch (error) {
      return done(error);
    }
  }),
);

passport.serializeUser((user, done) => done(null, user.id));
passport.deserializeUser(async (id, done) => {
  try {
    const { rows } = await database.query(
      `SELECT id, username, email, first_name, last_name, profile_image, bio, city
       FROM users WHERE id = $1`,
      [id],
    );
    done(null, rows[0] || false);
  } catch (error) {
    done(error);
  }
});

function calculateAverage(ratings) {
  if (!ratings.length) return null;
  const total = ratings.reduce((sum, rating) => sum + rating, 0);
  return Number((total / ratings.length).toFixed(1));
}

function findNextAvailableDate(today, bookingRanges) {
  let nextAvailableDate = today;
  for (const range of bookingRanges) {
    if (range.checkOut <= nextAvailableDate) continue;
    if (range.checkIn > nextAvailableDate) return nextAvailableDate;
    nextAvailableDate = range.checkOut;
  }
  return nextAvailableDate;
}

async function loadListings() {
  const { rows } = await database.query(`
    SELECT l.id, l.author_id AS "authorId", l.name, l.description,
           l.price::float AS price, l.location, l.phone_number,
           l.property_type AS "propertyType", l.property_size AS "propertySize",
           l.bed_count AS "bedCount", l.bath_count AS "bathCount",
           to_char(CURRENT_DATE, 'YYYY-MM-DD') AS "__today",
           COALESCE((
             SELECT json_agg(json_build_object(
               'checkIn', to_char(b.check_in, 'YYYY-MM-DD'),
               'checkOut', to_char(b.check_out, 'YYYY-MM-DD')
             ) ORDER BY b.check_in)
             FROM bookings b
             WHERE b.listing_id = l.id AND b.check_out > CURRENT_DATE
           ), '[]'::json) AS "__bookingRanges",
           COALESCE((
             SELECT json_agg(i.url ORDER BY i.position)
             FROM listing_images i WHERE i.listing_id = l.id
           ), '[]'::json) AS images,
           COALESCE((
             SELECT json_agg(a.amenity ORDER BY a.amenity)
             FROM listing_amenities a WHERE a.listing_id = l.id
           ), '[]'::json) AS amenities,
           COALESCE((
             SELECT json_agg(json_build_object(
               'id', r.id,
               'authorId', r.author_id,
               'author', json_build_object(
                 'id', u.id,
                 'firstName', u.first_name,
                 'lastName', u.last_name,
                 'profileImage', u.profile_image
               ),
               'rating', r.rating,
               'hostRating', r.host_rating,
               'amenityRatings', COALESCE((
                 SELECT json_object_agg(ar.amenity, ar.rating)
                 FROM review_amenity_ratings ar WHERE ar.review_id = r.id
               ), '{}'::json),
               'title', r.title,
               'content', r.content
             ) ORDER BY r.created_at)
             FROM reviews r JOIN users u ON u.id = r.author_id
             WHERE r.listing_id = l.id
           ), '[]'::json) AS reviews
    FROM listings l
    ORDER BY l.id
  `);
  return rows.map(({ __today, __bookingRanges, ...listing }) => ({
    ...listing,
    nextAvailableDate: findNextAvailableDate(__today, __bookingRanges),
  }));
}

function calculateRatingSummary(listing, listings) {
  const reviews = listing.reviews || [];
  const propertyRating = calculateAverage(reviews.map((review) => review.rating));
  const hostListings = listings.filter((item) => item.authorId === listing.authorId);
  const hostRatings = hostListings.flatMap((item) =>
    (item.reviews || []).map((review) => review.hostRating).filter((rating) => Number.isInteger(rating)),
  );

  const hostRating = calculateAverage(hostRatings);
  const amenityRatings = {};

  for (const amenity of listing.amenities || []) {
    const ratings = reviews
      .filter((review) => review.amenityRatings?.[amenity] !== undefined)
      .map((review) => review.amenityRatings[amenity]);
    amenityRatings[amenity] = calculateAverage(ratings);
  }

  return { propertyRating, hostRating, amenityRatings };
}

function serializeUser(user, listings) {
  const userListings = listings.filter((listing) => listing.authorId === user.id);
  const ratings = userListings.flatMap((listing) =>
    (listing.reviews || []).map((review) => review.hostRating).filter((rating) => Number.isInteger(rating)),
  );

  return {
    id: user.id,
    username: user.username,
    firstName: user.first_name,
    lastName: user.last_name,
    email: user.email,
    profileImage: user.profile_image,
    bio: user.bio,
    city: user.city,
    listings: userListings.map((listing) => {
      const listingReviews = listing.reviews || [];
      return {
        id: listing.id,
        name: listing.name,
        price: listing.price,
        location: listing.location,
        propertySize: listing.propertySize,
        bedCount: listing.bedCount,
        bathCount: listing.bathCount,
        description: listing.description,
        images: listing.images || [],
        amenities: listing.amenities || [],
        ratingSummary: {
          propertyRating: calculateAverage(listingReviews.map((review) => review.rating)),
          reviewCount: listingReviews.length,
        },
      };
    }),
    rating: calculateAverage(ratings) ?? 0,
  };
}

function requireAuthentication(req, res, next) {
  if (req.isAuthenticated()) return next();
  return res.status(401).json({ error: "Please sign in to continue." });
}

function isValidDateOnly(value) {
  if (typeof value !== "string" || !/^\d{4}-\d{2}-\d{2}$/.test(value) || Number(value.slice(0, 4)) < 1) {
    return false;
  }
  const date = new Date(`${value}T00:00:00.000Z`);
  return Number.isFinite(date.getTime()) && date.toISOString().slice(0, 10) === value;
}

// Gravatar serves the user's avatar if the email has one; otherwise d=initials
// makes it render the user's first/last initials instead.
function gravatarUrl(email, firstName, lastName) {
  const hash = crypto.createHash("sha256").update(email.trim().toLowerCase()).digest("hex");
  const params = new URLSearchParams({ s: "256", d: "initials", name: `${firstName} ${lastName}` });
  return `https://gravatar.com/avatar/${hash}?${params}`;
}

function publicAccount(user) {
  return {
    id: user.id,
    username: user.username,
    firstName: user.first_name,
    lastName: user.last_name,
    email: user.email,
    profileImage: user.profile_image,
    bio: user.bio,
    city: user.city,
  };
}

app.post("/api/auth/signup", async (req, res, next) => {
  const { username, password } = req.body;
  const email = typeof req.body.email === "string" ? req.body.email.trim().toLowerCase() : "";
  const firstName = typeof req.body.firstName === "string" ? req.body.firstName.trim() : "";
  const lastName = typeof req.body.lastName === "string" ? req.body.lastName.trim() : "";
  if (
    typeof username !== "string" ||
    !/^[a-zA-Z0-9_-]{3,32}$/.test(username) ||
    typeof password !== "string" ||
    password.length < 8
  ) {
    return res.status(400).json({
      error: "Username must be 3-32 letters, numbers, underscores, or hyphens; password must be at least 8 characters.",
    });
  }
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email) || email.length > 254) {
    return res.status(400).json({ error: "Please enter a valid email address." });
  }
  if (!firstName || !lastName || firstName.length > 100 || lastName.length > 100) {
    return res.status(400).json({ error: "First and last name are required (up to 100 characters each)." });
  }

  try {
    const passwordHash = await bcrypt.hash(password, 12);
    const normalizedUsername = username.toLowerCase();
    const { rows } = await database.query(
      `INSERT INTO users (username, email, first_name, last_name, password_hash, profile_image, city)
       VALUES ($1, $2, $3, $4, $5, $6, $7)
       RETURNING id, username, email, first_name, last_name, profile_image, bio, city`,
      [normalizedUsername, email, firstName, lastName, passwordHash, gravatarUrl(email, firstName, lastName), defaultCity],
    );
    req.logIn(rows[0], (error) => {
      if (error) return next(error);
      return res.status(201).json({ user: publicAccount(rows[0]) });
    });
  } catch (error) {
    if (error.code === "23505") {
      const field = error.constraint === "users_email_key" ? "email" : "username";
      return res.status(409).json({ error: `That ${field} is already in use.` });
    }
    return next(error);
  }
});

app.post("/api/auth/login", (req, res, next) => {
  passport.authenticate("local", (error, user) => {
    if (error) return next(error);
    if (!user) return res.status(401).json({ error: "Invalid username/email or password." });
    req.logIn(user, (loginError) => {
      if (loginError) return next(loginError);
      return res.json({ user: publicAccount(user) });
    });
  })(req, res, next);
});

// Identify uploads by their leading bytes rather than trusting the client's
// Content-Type, so only real PNG/JPEG/GIF/WebP files are ever stored.
function detectImageExtension(buffer) {
  if (buffer.length < 12) return null;
  if (buffer.subarray(0, 8).equals(Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]))) return "png";
  if (buffer[0] === 0xff && buffer[1] === 0xd8 && buffer[2] === 0xff) return "jpg";
  if (buffer.subarray(0, 4).toString("ascii") === "GIF8") return "gif";
  if (buffer.subarray(0, 4).toString("ascii") === "RIFF" && buffer.subarray(8, 12).toString("ascii") === "WEBP") {
    return "webp";
  }
  return null;
}

app.put(
  "/api/users/me/profile-image",
  requireAuthentication,
  express.raw({ type: "image/*", limit: maxProfileImageBytes }),
  async (req, res, next) => {
    if (!Buffer.isBuffer(req.body) || req.body.length === 0) {
      return res.status(400).json({ error: "Please choose an image to upload." });
    }
    const extension = detectImageExtension(req.body);
    if (!extension) {
      return res.status(415).json({ error: "Profile pictures must be PNG, JPEG, GIF, or WebP images." });
    }

    try {
      await fs.mkdir(uploadsDir, { recursive: true });
      const filename = `${req.user.id}-${crypto.randomBytes(8).toString("hex")}.${extension}`;
      await fs.writeFile(path.join(uploadsDir, filename), req.body);

      const previousImage = req.user.profile_image;
      const { rows } = await database.query(
        `UPDATE users SET profile_image = $1 WHERE id = $2
         RETURNING id, username, email, first_name, last_name, profile_image, bio, city`,
        [`/uploads/${filename}`, req.user.id],
      );

      if (previousImage?.startsWith("/uploads/")) {
        fs.unlink(path.join(uploadsDir, path.basename(previousImage))).catch(() => {});
      }
      return res.json({ user: publicAccount(rows[0]) });
    } catch (error) {
      return next(error);
    }
  },
);

const maxBioLength = 1000;
const maxCityLength = 100;
const defaultCity = "Unknown";

// Update the signed-in user's editable profile fields (any subset of bio, city).
app.patch("/api/users/me", requireAuthentication, async (req, res, next) => {
  const { bio, city } = req.body;
  const updates = {};

  if (bio !== undefined) {
    if (typeof bio !== "string") return res.status(400).json({ error: "Bio must be text." });
    const trimmedBio = bio.trim();
    if (trimmedBio.length > maxBioLength) {
      return res.status(400).json({ error: `Bio must be ${maxBioLength} characters or fewer.` });
    }
    updates.bio = trimmedBio || null;
  }

  if (city !== undefined) {
    if (typeof city !== "string") return res.status(400).json({ error: "Location must be text." });
    const trimmedCity = city.trim();
    if (trimmedCity.length > maxCityLength) {
      return res.status(400).json({ error: `Location must be ${maxCityLength} characters or fewer.` });
    }
    updates.city = trimmedCity || defaultCity;
  }

  const columns = Object.keys(updates);
  if (!columns.length) {
    return res.status(400).json({ error: "Nothing to update." });
  }

  try {
    const assignments = columns.map((column, index) => `${column} = $${index + 1}`).join(", ");
    const { rows } = await database.query(
      `UPDATE users SET ${assignments} WHERE id = $${columns.length + 1}
       RETURNING id, username, email, first_name, last_name, profile_image, bio, city`,
      [...columns.map((column) => updates[column]), req.user.id],
    );
    return res.json({ user: publicAccount(rows[0]) });
  } catch (error) {
    return next(error);
  }
});

app.get("/api/auth/me", (req, res) => {
  if (!req.isAuthenticated()) return res.status(401).json({ error: "Not signed in." });
  return res.json({ user: publicAccount(req.user) });
});

app.post("/api/auth/logout", (req, res, next) => {
  req.logOut((error) => {
    if (error) return next(error);
    req.session.destroy((sessionError) => {
      if (sessionError) return next(sessionError);
      res.clearCookie("connect.sid");
      return res.status(204).end();
    });
  });
});

// Bounds for listing filters and the available amenity choices.
app.get("/api/listing-filters", async (req, res) => {
  const { rows } = await database.query(`
    SELECT min(price)::float AS min, max(price)::float AS max,
           min(property_size) AS "minSize", max(property_size) AS "maxSize",
           min(bed_count) AS "minBeds", max(bed_count) AS "maxBeds",
           min(bath_count) AS "minBaths", max(bath_count) AS "maxBaths"
    FROM listings
  `);
  const minPrice = Math.floor((rows[0].min ?? 0) / 10) * 10;
  const maxPrice = Math.max(Math.ceil((rows[0].max ?? 0) / 10) * 10, minPrice + 10);
  res.json({
    minPrice,
    maxPrice,
    minSize: rows[0].minSize ?? 1,
    maxSize: rows[0].maxSize ?? 1,
    minBeds: rows[0].minBeds ?? 0,
    maxBeds: rows[0].maxBeds ?? 0,
    minBaths: rows[0].minBaths ?? 0,
    maxBaths: rows[0].maxBaths ?? 0,
    amenities: amenityOptions,
  });
});

app.get("/api/listings", async (req, res) => {
  res.json(await loadListings());
});

app.post("/api/listings", requireAuthentication, receiveListingImages, async (req, res) => {
  let {
    name, description, price, images, amenities, location, phone_number,
    propertyType = "apartment", propertySize, bedCount, bathCount,
  } = req.body;

  if (typeof amenities === "string") {
    try {
      amenities = JSON.parse(amenities);
    } catch (error) {
      return res.status(400).json({ error: "Amenities must be a valid list." });
    }
  }
  if (typeof images === "string") {
    try {
      images = JSON.parse(images);
    } catch (error) {
      return res.status(400).json({ error: "Images must be a valid list." });
    }
  }

  if (
    typeof name !== "string" || !name.trim() ||
    typeof description !== "string" || !description.trim() ||
    !Number.isFinite(Number(price)) || Number(price) <= 0 ||
    typeof location !== "string" || !location.trim() ||
    !propertyTypes.includes(propertyType) ||
    !Number.isInteger(Number(propertySize)) || Number(propertySize) <= 0 ||
    !Number.isInteger(Number(bedCount)) || Number(bedCount) < 0 ||
    !Number.isInteger(Number(bathCount)) || Number(bathCount) < 0
  ) {
    return res.status(400).json({ error: "Please provide valid listing information." });
  }
  if (images !== undefined && (!Array.isArray(images) || !images.every((image) => typeof image === "string"))) {
    return res.status(400).json({ error: "Images must be an array of strings." });
  }
  if (amenities !== undefined && (!Array.isArray(amenities) || !amenities.every((amenity) => amenityOptions.includes(amenity)))) {
    return res.status(400).json({ error: "One or more amenities are not supported." });
  }

  const uploadedFiles = req.files || [];
  const extensions = uploadedFiles.map((file) => detectImageExtension(file.buffer));
  if (extensions.some((extension) => !extension)) {
    return res.status(415).json({ error: "Listing images must be PNG, JPEG, GIF, or WebP files." });
  }

  const client = await database.connect();
  const savedImagePaths = [];
  let transactionStarted = false;
  let committed = false;
  try {
    const uploadedImageUrls = [];
    if (uploadedFiles.length > 0) {
      await fs.mkdir(uploadsDir, { recursive: true });
      for (const [index, file] of uploadedFiles.entries()) {
        const filename = `${req.user.id}-${crypto.randomBytes(16).toString("hex")}.${extensions[index]}`;
        const imagePath = path.join(uploadsDir, filename);
        await fs.writeFile(imagePath, file.buffer, { flag: "wx" });
        savedImagePaths.push(imagePath);
        uploadedImageUrls.push(`/uploads/${filename}`);
      }
    }

    await client.query("BEGIN");
    transactionStarted = true;
    const result = await client.query(
      `INSERT INTO listings
         (author_id, name, description, price, location, phone_number,
          property_type, property_size, bed_count, bath_count)
       VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10)
       RETURNING id`,
      [
        req.user.id, name.trim(), description.trim(), Number(price), location.trim(),
        phone_number || "", propertyType, Number(propertySize), Number(bedCount), Number(bathCount),
      ],
    );
    const listingId = result.rows[0].id;
    for (const [position, image] of [...(images || []), ...uploadedImageUrls].entries()) {
      await client.query(
        "INSERT INTO listing_images (listing_id, url, position) VALUES ($1, $2, $3)",
        [listingId, image, position],
      );
    }
    for (const amenity of amenities || []) {
      await client.query(
        "INSERT INTO listing_amenities (listing_id, amenity) VALUES ($1, $2)",
        [listingId, amenity],
      );
    }
    await client.query("COMMIT");
    transactionStarted = false;
    committed = true;
    const listing = (await loadListings()).find((item) => item.id === listingId);
    return res.status(201).json({ message: "Listing created successfully.", listing });
  } catch (error) {
    if (transactionStarted) {
      try {
        await client.query("ROLLBACK");
      } catch (rollbackError) {
        console.error("Unable to roll back listing creation:", rollbackError);
      }
    }
    if (!committed) {
      for (const imagePath of savedImagePaths) {
        try {
          await fs.unlink(imagePath);
        } catch (cleanupError) {
          if (cleanupError.code !== "ENOENT") {
            console.error("Unable to remove an unclaimed listing image:", cleanupError);
          }
        }
      }
    }
    throw error;
  } finally {
    client.release();
  }
});

app.delete("/api/listings/:id", requireAuthentication, async (req, res) => {
  const id = Number(req.params.id);
  if (!Number.isInteger(id) || id <= 0) {
    return res.status(400).json({ error: "Invalid listing ID." });
  }

  const result = await database.query(
    "DELETE FROM listings WHERE id = $1 AND author_id = $2 RETURNING id",
    [id, req.user.id],
  );
  if (!result.rowCount) {
    return res.status(404).json({ error: "Listing not found." });
  }

  return res.json({ message: "Listing deleted successfully." });
});

app.get("/api/listings/:id", async (req, res) => {
  const id = Number(req.params.id);

  if (!Number.isInteger(id) || id <= 0) {
    return res.status(400).json({ error: "Invalid listing ID." });
  }

  const listings = await loadListings();
  const listing = listings.find((item) => item.id === id);
  if (!listing) {
    return res.status(404).json({ error: "Listing not found." });
  }

  const [ownerResult, unavailableDatesResult] = await Promise.all([
    database.query(
      `SELECT id, first_name, last_name, profile_image
       FROM users WHERE id = $1`,
      [listing.authorId],
    ),
    database.query(
      `SELECT to_char(check_in, 'YYYY-MM-DD') AS "checkIn",
              to_char(check_out, 'YYYY-MM-DD') AS "checkOut"
       FROM bookings
       WHERE listing_id = $1 AND check_out > CURRENT_DATE
       ORDER BY check_in`,
      [id],
    ),
  ]);
  const owner = ownerResult.rows[0];

  res.json({
    ...listing,
    unavailableDates: unavailableDatesResult.rows,
    owner: owner
      ? {
          id: owner.id,
          firstName: owner.first_name,
          lastName: owner.last_name,
          profileImage: owner.profile_image,
        }
      : null,
    ratingSummary: calculateRatingSummary(listing, listings),
  });
});

app.post("/api/listings/:id/bookings", requireAuthentication, async (req, res) => {
  const listingId = Number(req.params.id);
  const { checkIn, checkOut } = req.body;

  if (!Number.isInteger(listingId) || listingId <= 0) {
    return res.status(400).json({ error: "Invalid listing ID." });
  }
  if (
    !isValidDateOnly(checkIn) ||
    !isValidDateOnly(checkOut) ||
    checkOut <= checkIn
  ) {
    return res.status(400).json({ error: "Choose valid check-in and check-out dates." });
  }

  const client = await database.connect();
  try {
    await client.query("BEGIN");
    const listingResult = await client.query(
      `SELECT author_id, price::float AS "pricePerNight"
       FROM listings WHERE id = $1 FOR UPDATE`,
      [listingId],
    );
    const listing = listingResult.rows[0];
    if (!listing) {
      await client.query("ROLLBACK");
      return res.status(404).json({ error: "Listing not found." });
    }
    if (listing.author_id === req.user.id) {
      await client.query("ROLLBACK");
      return res.status(400).json({ error: "You cannot book your own listing." });
    }

    const dateValidation = await client.query(
      "SELECT $1::date < CURRENT_DATE AS check_in_is_past",
      [checkIn],
    );
    if (dateValidation.rows[0].check_in_is_past) {
      await client.query("ROLLBACK");
      return res.status(400).json({ error: "Check-in must be today or a future date." });
    }

    const conflict = await client.query(
      `SELECT id FROM bookings
       WHERE listing_id = $1
         AND check_in < $3::date
         AND check_out > $2::date
       LIMIT 1`,
      [listingId, checkIn, checkOut],
    );
    if (conflict.rowCount) {
      await client.query("ROLLBACK");
      return res.status(409).json({ error: "Those dates are unavailable. Choose a different stay." });
    }

    const bookingResult = await client.query(
      `INSERT INTO bookings (listing_id, guest_id, check_in, check_out, price_per_night)
       VALUES ($1, $2, $3::date, $4::date, $5)
       RETURNING id,
                 to_char(check_in, 'YYYY-MM-DD') AS "checkIn",
                 to_char(check_out, 'YYYY-MM-DD') AS "checkOut",
                 (check_out - check_in)::integer AS nights,
                 price_per_night::float AS "pricePerNight"`,
      [listingId, req.user.id, checkIn, checkOut, listing.pricePerNight],
    );
    await client.query("COMMIT");

    const booking = bookingResult.rows[0];
    booking.totalPrice = booking.nights * booking.pricePerNight;
    return res.status(201).json({ message: "Stay booked successfully.", booking });
  } catch (error) {
    await client.query("ROLLBACK");
    throw error;
  } finally {
    client.release();
  }
});

app.get("/api/users", async (req, res) => {
  const [users, listings] = await Promise.all([
    database.query(
      `SELECT id, username, email, first_name, last_name, profile_image, bio, city
       FROM users ORDER BY id`,
    ).then((result) => result.rows),
    loadListings(),
  ]);
  res.json(users.map((user) => serializeUser(user, listings)));
});

app.get("/api/users/:id", async (req, res) => {
  const id = Number(req.params.id);

  if (!Number.isInteger(id) || id <= 0) {
    return res.status(400).json({
      error: "Invalid user ID.",
      message: "Please provide a valid user ID.",
    });
  }

  const [userResult, listings] = await Promise.all([
    database.query(
      `SELECT id, username, email, first_name, last_name, profile_image, bio, city
       FROM users WHERE id = $1`,
      [id],
    ),
    loadListings(),
  ]);
  const user = userResult.rows[0];
  if (!user) {
    return res.status(404).json({ error: "User not found." });
  }

  res.json(serializeUser(user, listings));
});

app.post("/api/listings/:id/reviews", requireAuthentication, async (req, res) => {
  const id = Number(req.params.id);

  if (!Number.isInteger(id) || id <= 0) {
    return res.status(400).json({ error: "Invalid listing ID." });
  }

  const listings = await loadListings();
  const listing = listings.find((item) => item.id === id);
  if (!listing) {
    return res.status(404).json({ error: "Listing not found." });
  }

  const { rating, hostRating, amenityRatings, title, content } = req.body;

  if (!Number.isInteger(rating) || rating < 1 || rating > 5) {
    return res.status(400).json({ error: "Property rating must be between 1 and 5." });
  }

  if (!Number.isInteger(hostRating) || hostRating < 1 || hostRating > 5) {
    return res.status(400).json({ error: "Host rating must be between 1 and 5." });
  }

  if (typeof title !== "string" || !title.trim() || typeof content !== "string" || !content.trim()) {
    return res.status(400).json({ error: "Review title and content are required." });
  }

  const ratings = amenityRatings ?? {};
  if (typeof ratings !== "object" || ratings === null || Array.isArray(ratings)) {
    return res.status(400).json({ error: "Amenity ratings must be an object." });
  }

  for (const [amenity, amenityRating] of Object.entries(ratings)) {
    if (!listing.amenities.includes(amenity) || !amenityOptions.includes(amenity)) {
      return res.status(400).json({ error: `${amenity} is not an amenity offered by this listing.` });
    }

    if (!Number.isInteger(amenityRating) || amenityRating < 1 || amenityRating > 5) {
      return res.status(400).json({ error: `Rating for ${amenity} must be between 1 and 5.` });
    }
  }

  const client = await database.connect();
  try {
    await client.query("BEGIN");
    const result = await client.query(
      `INSERT INTO reviews (listing_id, author_id, rating, host_rating, title, content)
       VALUES ($1, $2, $3, $4, $5, $6)
       RETURNING id`,
      [id, req.user.id, rating, hostRating, title.trim(), content.trim()],
    );
    for (const [amenity, amenityRating] of Object.entries(ratings)) {
      await client.query(
        `INSERT INTO review_amenity_ratings (review_id, amenity, rating)
         VALUES ($1, $2, $3)`,
        [result.rows[0].id, amenity, amenityRating],
      );
    }
    await client.query("COMMIT");
    const newReview = {
      authorId: req.user.id,
      rating,
      hostRating,
      amenityRatings: ratings,
      title: title.trim(),
      content: content.trim(),
    };
    return res.status(201).json({ message: "Review submitted successfully.", review: newReview });
  } catch (error) {
    await client.query("ROLLBACK");
    if (error.code === "23505") {
      return res.status(409).json({ error: "You have already reviewed this listing." });
    }
    throw error;
  } finally {
    client.release();
  }
});

app.use((error, req, res, next) => {
  console.error(error);
  if (res.headersSent) return next(error);
  if (error.type === "entity.too.large") {
    return res.status(413).json({ error: "That image is too large (5 MB max)." });
  }
  return res.status(500).json({ error: "An unexpected server error occurred." });
});

database.query("SELECT 1 FROM users LIMIT 0")
  .then(async () => {
    await database.query(`
      CREATE TABLE IF NOT EXISTS bookings (
        id integer GENERATED BY DEFAULT AS IDENTITY PRIMARY KEY,
        listing_id integer NOT NULL REFERENCES listings(id) ON DELETE CASCADE,
        guest_id integer NOT NULL REFERENCES users(id) ON DELETE CASCADE,
        check_in date NOT NULL,
        check_out date NOT NULL,
        price_per_night numeric(10, 2) NOT NULL CHECK (price_per_night > 0),
        created_at timestamptz NOT NULL DEFAULT now(),
        CONSTRAINT booking_dates_ordered CHECK (check_out > check_in)
      )
    `);
    await database.query(
      "CREATE INDEX IF NOT EXISTS bookings_listing_dates_idx ON bookings (listing_id, check_in, check_out)",
    );
    app.listen(port, () => {
      console.log(`Listening on port ${port}`);
    });
  })
  .catch((error) => {
    console.error("Unable to connect to PostgreSQL:", error);
    process.exitCode = 1;
  });
