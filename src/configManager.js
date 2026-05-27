const fs = require('fs-extra');
const path = require('path');
const os = require('os');

const ACTUAL_CONFIG_PATH = path.join(os.homedir(), '.config', 'opencode', 'opencode.json');

async function readConfig() {
    try {
        console.log('Attempting to read config from:', ACTUAL_CONFIG_PATH);
        await fs.ensureDir(path.dirname(ACTUAL_CONFIG_PATH));
        if (await fs.pathExists(ACTUAL_CONFIG_PATH)) {
            const data = await fs.readFile(ACTUAL_CONFIG_PATH, 'utf-8');
            return JSON.parse(data);
        }
    } catch (error) {
        console.error('Error reading config:', error);
    }
    return {}; // Return empty object if not found or error
}

async function writeConfig(config) {
    try {
        await fs.ensureDir(path.dirname(ACTUAL_CONFIG_PATH));
        await fs.writeFile(ACTUAL_CONFIG_PATH, JSON.stringify(config, null, 2), 'utf-8');
        return true;
    } catch (error) {
        console.error('Error writing config:', error);
        return false;
    }
}

module.exports = { readConfig, writeConfig };

