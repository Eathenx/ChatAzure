import express from 'express';
import { createServer } from 'http';
import { Server } from 'socket.io';
import bodyParser from 'body-parser';
import 'dotenv/config';
import { AzureOpenAI } from "openai";

const apiKey = process.env.AZURE_OPENAI_API_KEY;
const apiVersion = "2024-04-01-preview";
const endpoint = "https://22030-mhxrid58-eastus2.cognitiveservices.azure.com/";
const modelName = "gpt-35-turbo";
const deployment = "gpt-35-turbo";
const options = { endpoint, apiKey, deployment, apiVersion };

const openaiClient = new AzureOpenAI(options);

const app = express();
const httpServer = createServer(app);
const io = new Server(httpServer, {
    cors: {
        origin: "*", 
        methods: ["GET", "POST"]
    }
});
const PORT = 3000;
const SIMPLE_AUTH_KEY = "mi-clave-secreta-123"; 

app.use(bodyParser.json());

app.use((req, res, next) => {
    if (req.headers['x-auth-key'] !== SIMPLE_AUTH_KEY) {
        return res.status(401).json({ error: "Unauthorized", message: "Clave de autenticación inválida." });
    }
    next();
});

const clientSockets = {};

io.on('connection', (socket) => {
    console.log(`Cliente conectado`);

    const clientId = socket.handshake.query.clientId;
    if (clientId) {
        clientSockets[clientId] = socket;
    } else {
        console.log(`Cliente sin clientId. No se asociará.`);
    }

    socket.on('disconnect', () => {
        for (const id in clientSockets) {
            if (clientSockets[id] === socket) {
                delete clientSockets[id];
                console.log(`Cliente: ${id} desconectado`);
                break;
            }
        }
    });
});


app.post('/chat', async (req, res) => {
    const { prompt, clientId } = req.body;
    
    if (!prompt || !clientId) {
        return res.status(400).json({ error: "BadRequest", message: "Faltan 'prompt' o 'clientId'." });
    }

    try {
        const socket = clientSockets[clientId];
        
        if (socket) {
            
        } else {
            console.warn(`No se encontró socket para clientId`);
            // Inform the HTTP client instead of leaving the request hanging
            return res.status(404).json({ error: 'NoSocket', message: 'No hay conexión websocket para el clientId proporcionado.' });
        }

        const response = await openaiClient.chat.completions.create({
            messages: [
                { role: "system", content: "Eres un experto en computadoras y tecnologias de TI. Responde de forma concisa." },
                { role: "user", content: prompt }
            ],
            max_tokens: 256,
            temperature: 1,
            top_p: 1,
            model: modelName
        });

        const chatResponse = response.choices[0].message.content;

        // Send the chat response via websocket to the client
        socket.emit('chatResponse', { prompt, answer: chatResponse });

        // Also respond to the HTTP request so the caller does not timeout
        return res.json({ message: 'Chat processed', taskId: Date.now().toString(), answer: chatResponse });

    } catch (error) {
        console.error("Error al llamar a Azure OpenAI:", error);
        const socket = clientSockets[clientId];
        if (socket) {
            socket.emit('remoteError', { 
                message: "Error en el chat", 
                details: error.message 
            });
        }
    }
});

httpServer.listen(PORT, () => {
    console.log(`Server en http://localhost:${PORT}`);
});