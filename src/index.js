const express = require('express');
const morgan = require('morgan');
const cors = require('cors');
const path = require('path');
const killPort = require('kill-port');
const { ethers } = require('ethers');

require('dotenv').config();

const app = express();
const PORT =  3001;

const checkPort = async (port, maxPort = 65535) => {

    if (port > maxPort) {
        throw new Error("No available ports found");
    }

    try {
        
        return port;
    } catch (err) {
        return checkPort(port + 1, maxPort);
    }
};

(async () => {
    const safePort = await checkPort(PORT);
    const getPort = (await import('get-port')).default; // dynamic import
    const final_port = await getPort({ port: safePort });

    console.log(`Port ${final_port} is free. Ready to start server.`);

    // Middleware
    app.use(cors({ origin: `http://localhost:${final_port}` }));
    app.use(express.json());
    app.use(morgan('dev'));

    // Routes
    app.use('/api/items', require('./routes/items'));
    app.use('/api/stats', require('./routes/stats'));

  
    app.get('/api/apifortest', async (req, res) => {
        try {
            const provider = new ethers.JsonRpcProvider('https://ethereum-rpc.publicnode.com');
            const contractAddress = '0xA0b86991c6218b36c1d19D4a2e9Eb0cE3606eB48';
            const abi = [
                'function name() view returns (string)',
                'function symbol() view returns (string)',
                'function totalSupply() view returns (uint256)'
            ];

            const contract = new ethers.Contract(contractAddress, abi, provider);

            const [name, symbol, totalSupply] = await Promise.all([
                contract.name(),
                contract.symbol(),
                contract.totalSupply()
            ]);

            const result = {
                name,
                symbol,
                totalSupply: totalSupply.toString(),
                contractAddress
            };

            console.log('Smart Contract Data Fetched Successfully:');
            console.log(JSON.stringify(result, null, 2));

            res.json(result);
        } catch (error) {
            console.error('Error fetching smart contract data:', error);
            res.status(500).json({ error: 'Failed to fetch contract data', details: error.message });
        }
    });

    require('./config/dbHandler.js').connect();


    // Serve static files in production
    if (process.env.NODE_ENV === 'production') {
        app.use(express.static('client/build'));
        app.get('*', (req, res) => {
            res.sendFile(path.resolve(__dirname, 'client', 'build', 'index.html'));
        });
    }

    // Start server
    app.listen(final_port, () => {
        console.log(`Backend running on http://localhost:${final_port}`);
    });
})();