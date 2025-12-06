import express from 'express'
import {config} from "./configurations/appConfig.js";
import {errorHandler} from "./errorHandler/errorHandler.js";
import {bookRouter} from "./routers/bookRouter.js";
import morgan from "morgan";
import * as fs from "node:fs";
import {accountRouter} from "./routers/accountRouter.js";
import {authenticate, skipRoutes} from "./middleware/authentication.js";
import {accountServiceMongo} from "./service/AccountServiceImplMongo.js";
import {authorize} from "./middleware/authorization.js";
import {Roles} from "./utils/libTypes.js";
import {rateLimitMiddleware} from "./middleware/rateLimit.js";

export const launchServer = () => {
    const app = express();

    app.listen(config.port, () => {
        console.log(`Server runs at http://localhost:${config.port}`);
    })
    const logStream = fs.createWriteStream('app.log',{flags:'a'})
    
    //==================Middleware=================
    app.use(authenticate(accountServiceMongo))
    app.use(skipRoutes(config.skipRoutesArr))
    app.use(authorize(config.pathRoles as Record<string, Roles[]>))
    // Added rate limiting middleware
    app.use(rateLimitMiddleware())
    app.use(express.json())
    app.use(morgan('combined'))
    app.use(morgan('common', {stream: logStream}))
    
    //===================Router====================
    app.use('/api/books', bookRouter);
    app.use('/account', accountRouter);
    app.use((req, res) => {
        res.status(404).send("Page not found")
    })

    //==================ErrorHandler===============
    app.use(errorHandler);
}
