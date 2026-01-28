import { Injectable, UnauthorizedException } from '@nestjs/common';
import { JwtService } from '@nestjs/jwt';
import { UsersService } from '../users/users.service';

@Injectable()
export class AuthService {
    constructor(
        private usersService: UsersService,
        private jwtService: JwtService,
    ) { }

    async login(email: string, password: string): Promise<{ access_token: string }> {
        let user = await this.usersService.findByEmail(email);

        if (!user) {
            user = await this.usersService.createUser(email, password);
        } else {
            const isPasswordValid = await this.usersService.validatePassword(password, user.password);

            if (!isPasswordValid) {
                throw new UnauthorizedException('Invalid credentials');
            }
        }

        const payload = { sub: user.id, email: user.email };
        const access_token = await this.jwtService.signAsync(payload);

        return { access_token };
    }

    async validateUser(userId: number, email: string) {
        const user = await this.usersService.findByEmail(email);

        if (!user || user.id !== userId) {
            return null;
        }

        return user;
    }
}
